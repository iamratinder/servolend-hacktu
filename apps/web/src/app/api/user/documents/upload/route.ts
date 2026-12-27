import { mimeTypes } from '@/server/documents';
import { HttpError, json } from '@/server/http';
import { DocumentFile } from '@/server/models';
import { authenticated, objectId } from '@/server/session';

const chunkSize = 4 * 1024 * 1024;
const maxSize = 10 * 1024 * 1024;
const documentTypes = ['PAN_CARD', 'AADHAR_CARD', 'INCOME_PROOF', 'BANK_STATEMENT'];
const fields = ['file', 'documentType', 'size', 'offset', 'uploadId'];

async function readUpload(request: Request) {
  // Allow multipart overhead on top of a full 4 MiB chunk.
  if (Number(request.headers.get('content-length')) > chunkSize + 64 * 1024) {
    throw new HttpError(400, 'Upload chunks cannot exceed 4 MiB');
  }
  let form;
  try {
    form = await request.formData();
  } catch {
    throw new HttpError(400, 'Invalid multipart form');
  }
  for (const [key, value] of form) {
    if (!fields.includes(key) || form.getAll(key).length !== 1 ||
        (key !== 'file' && (typeof value !== 'string' || value.length > 256))) {
      throw new HttpError(400, 'Invalid upload fields');
    }
  }
  const chunk = form.get('file');
  const name = form.get('documentType');
  if (!chunk || typeof chunk === 'string' || typeof name !== 'string' || !documentTypes.includes(name)) {
    throw new HttpError(400, 'File and valid document type required');
  }
  if (!mimeTypes.includes(chunk.type)) throw new HttpError(400, 'Only PDF, JPG and PNG files are allowed');
  if (chunk.size > chunkSize) throw new HttpError(400, 'Upload chunks cannot exceed 4 MiB');
  const size = Number(form.get('size') ?? chunk.size);
  const offset = Number(form.get('offset') ?? 0);
  if (!Number.isInteger(size) || size <= 0 || size > maxSize ||
      !Number.isInteger(offset) || offset < 0 || offset >= size || offset % chunkSize !== 0 ||
      chunk.size !== Math.min(chunkSize, size - offset)) {
    throw new HttpError(400, 'Invalid upload size or offset');
  }
  const uploadId = form.get('uploadId');
  if (offset && (typeof uploadId !== 'string' || !objectId.test(uploadId))) {
    throw new HttpError(400, 'Invalid upload ID');
  }
  return { name, size, offset, uploadId, chunk };
}

export const POST = authenticated(async (user, request) => {
  const { name, size, offset, uploadId, chunk } = await readUpload(request);
  const owner = user._id;
  const metadata = { owner, name, size, originalName: chunk.name, mimeType: chunk.type };
  const buffer = Buffer.from(await chunk.arrayBuffer());
  // Match the owner, metadata and byte position atomically to prevent replay.
  const file = offset === 0
    ? await DocumentFile.create({
        ...metadata, chunks: [buffer], received: chunk.size, expiresAt: new Date(Date.now() + 3_600_000),
      })
    : await DocumentFile.findOneAndUpdate(
        { _id: uploadId, ...metadata, received: offset, expiresAt: { $gt: new Date() } },
        { $push: { chunks: buffer }, $inc: { received: chunk.size } },
        { new: true, projection: { chunks: 0 } },
      );
  if (!file) throw new HttpError(409, 'Upload expired or out of order');
  if (file.received < size) return json({ uploadId: file._id }, 202);

  const index = user.documents.findIndex(doc => doc.name === name);
  const previous = user.documents[index]?.fileId;
  const document = {
    name, size, fileId: file._id, originalName: file.originalName, mimeType: file.mimeType,
    status: 'PENDING' as const, uploadDate: new Date(),
  };
  if (index === -1) user.documents.push(document);
  else user.set(`documents.${index}`, document);

  const key = { _id: file._id, owner };
  const result = await DocumentFile.updateOne(key, { $unset: { expiresAt: 1 } });
  if (!result.matchedCount) throw new HttpError(409, 'Upload expired');
  try {
    await user.save();
  } catch (error) {
    await DocumentFile.deleteOne(key);
    throw error;
  }
  if (previous) await DocumentFile.deleteOne({ _id: previous, owner });
  return json({ message: 'Document uploaded successfully', document });
});
