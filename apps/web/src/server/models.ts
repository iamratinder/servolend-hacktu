import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';

export const ownershipTypes = ['RENT', 'MORTGAGE', 'OWN', 'OTHER'] as const;
export const loanIntents = [
  'EDUCATION', 'PERSONAL', 'MEDICAL', 'VENTURE', 'DEBT_CONSOLIDATION', 'HOME_IMPROVEMENT',
] as const;
export const languages = ['English', 'Hindi', 'Gujarati'] as const;
export const channels = ['email', 'sms', 'push'] as const;
export const documentStatuses = ['PENDING', 'VERIFIED', 'REJECTED', 'REQUIRED'] as const;
export const kycStatuses = ['pending', 'verified', 'rejected'] as const;

const userSchema = new Schema({
  role: { type: String, enum: ['ADMIN', 'LOAN_OFFICER', 'USER'], default: 'USER' },
  googleId: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  picture: String,
  phone: { type: String, trim: true },
  address: { type: String, trim: true },
  occupation: { type: String, trim: true },
  employerName: { type: String, trim: true },
  monthlyIncome: { type: String, trim: true },
  creditScore: { type: String, trim: true },
  profileStatus: { type: String, enum: ['pending', 'complete'], default: 'pending' },
  kycStatus: { type: String, enum: kycStatuses, default: 'pending' },
  preferredLanguage: { type: String, enum: languages, default: 'English' },
  communicationPreferences: [{ type: String, enum: channels }],
  documents: [{
    name: { type: String, required: true },
    status: { type: String, enum: documentStatuses, default: 'PENDING' },
    uploadDate: { type: Date, default: Date.now },
    filePath: String, // Old disk-backed uploads require re-upload.
    fileId: Schema.Types.ObjectId,
    originalName: String,
    mimeType: String,
    size: Number,
    rejectionReason: String,
  }],
  loanApplication: {
    age: { type: Number, min: 18, max: 100 },
    income: { type: Number, min: 0 },
    ownership: { type: String, enum: ownershipTypes },
    employment_len: { type: Number, min: 0 },
    loan_intent: { type: String, enum: loanIntents },
    loan_amnt: { type: Number, min: 0 },
    loan_int_rate: { type: Number, min: 0, max: 100 },
    loan_percent_income: { type: Number, min: 0 },
    cred_hist_len: { type: Number, min: 0 },
    status: { type: String, enum: ['draft', 'submitted', 'approved', 'rejected'], default: 'draft' },
    eligibilityScore: { type: Number, min: 0, max: 100 },
    lastUpdated: { type: Date, default: Date.now },
  },
  memberSince: { type: Date, default: Date.now, immutable: true },
  createdAt: { type: Date, default: Date.now, immutable: true },
  updatedAt: { type: Date, default: Date.now },
}, {
  collection: 'users',
  // A review must not approve a different file uploaded during the request.
  optimisticConcurrency: true,
  toJSON: {
    versionKey: false,
    transform: (_doc, result) => { Reflect.deleteProperty(result, 'googleId'); },
  },
});

userSchema.pre('save', function () {
  this.updatedAt = new Date();
  if (this.isModified('loanApplication') && this.loanApplication) {
    this.loanApplication.lastUpdated = this.updatedAt;
  }
});

// At most 10 MiB in one Mongo document. Only incomplete uploads have a TTL.
const fileSchema = new Schema({
  owner: { type: Schema.Types.ObjectId, required: true, index: true },
  name: { type: String, required: true },
  originalName: { type: String, required: true },
  mimeType: { type: String, required: true },
  size: { type: Number, required: true },
  received: { type: Number, required: true },
  chunks: [Buffer],
  expiresAt: { type: Date, expires: 0 },
}, { collection: 'documentfiles' });

type UserData = InferSchemaType<typeof userSchema>;
type FileData = InferSchemaType<typeof fileSchema>;
export const User: Model<UserData> = mongoose.models.User ?? mongoose.model('User', userSchema);
export const DocumentFile: Model<FileData> =
  mongoose.models.DocumentFile ?? mongoose.model('DocumentFile', fileSchema);
export type UserDocument = InstanceType<typeof User>;
