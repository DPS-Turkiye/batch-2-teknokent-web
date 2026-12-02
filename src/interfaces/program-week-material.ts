/** One file of a week's Eğitim materyalleri, as the backend lists it; the file itself is downloaded by its id. */
export type ProgramWeekMaterial = {
  id: string;
  week: number;
  filename: string;
  contentType: string;
  sizeBytes: number;
  createdAt: string;
};
