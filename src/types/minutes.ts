export type UploadInput = {
  file: File | null;
  meetingDate: string;
  glossary: string;
};

export type ReviewMeta = {
  fileName: string;
  seconds: number;
  meetingTypeReason?: string | null;
  transcript: string;
};
