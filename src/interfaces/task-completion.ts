/** Done over all of the mentors' tasks: counts only, the backend sends no task text. */
export type TaskCompletion = {
  total: number;
  completed: number;
  /** Null when there is no task yet. */
  percent: number | null;
};
