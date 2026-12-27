import { z } from 'zod';
import { HttpError, json, readJson } from '@/server/http';
import { DocumentFile, documentStatuses, User } from '@/server/models';
import { authenticated, objectId, requireAdmin, reviewTarget } from '@/server/session';

export const mimeTypes = ['application/pdf', 'image/jpeg', 'image/png'];
const review = z.object({
  userId: z.string(),
  documentName: z.string().min(1),
  status: z.enum(documentStatuses),
  rejectionReason: z.string().max(2000).optional(),
});

export function reviewDocument(returnDocumentOnly: boolean) {
  return authenticated(async (admin, request) => {
    requireAdmin(admin);
    const { userId, documentName, status, rejectionReason } = review.parse(await readJson(request));
    const user = await reviewTarget(admin, userId);
    const document = user.documents.find(doc => doc.name === documentName);
    if (!document) throw new HttpError(404, 'Document not found');
    document.status = status;
    document.rejectionReason = status === 'REJECTED' ? rejectionReason : undefined;
    await user.save();
    return json(returnDocumentOnly ? document : user);
  });
}

type DocumentContext = { params: Promise<{ documentType: string }> };

export function serveDocument(download: boolean) {
  return authenticated(async (viewer, request, context: DocumentContext) => {
    const { documentType } = await context.params;
    const userId = new URL(request.url).searchParams.get('userId');
    let user = viewer;
    if (userId !== null) {
      requireAdmin(viewer);
      if (!objectId.test(userId)) throw new HttpError(400, 'Invalid user ID');
      const target = await User.findById(userId);
      if (!target) throw new HttpError(404, 'User not found');
      user = target;
    }
    const doc = user.documents.find(item => item.name === documentType);
    if (!doc?.fileId) {
      if (doc?.filePath) throw new HttpError(410, 'Legacy document needs re-upload');
      throw new HttpError(404, 'Document not found');
    }
    const file = await DocumentFile.findOne({ _id: doc.fileId, owner: user._id });
    if (!file) throw new HttpError(404, 'Document not found');

    const filename = (file.originalName || 'document').replace(/[^\w .-]/g, '_');
    const disposition = download ? `attachment; filename="${filename}"` : 'inline';
    const chunks = file.chunks.values();
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        const chunk = chunks.next();
        if (chunk.done) controller.close();
        else controller.enqueue(chunk.value);
      },
    });
    return new Response(stream, {
      headers: {
        'Content-Type': mimeTypes.includes(file.mimeType) ? file.mimeType : 'application/octet-stream',
        'Content-Disposition': disposition,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
      },
    });
  });
}
