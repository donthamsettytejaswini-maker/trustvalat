const mongoose = require('mongoose');

const fileBlobSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
    },
    kind: {
      type: String,
      enum: ['document', 'backup'],
      required: true,
    },
    mimeType: {
      type: String,
      default: 'application/octet-stream',
    },
    data: {
      type: Buffer,
      required: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('FileBlob', fileBlobSchema);
