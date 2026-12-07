// Colores por prioridad de tarea (P1–P5), compartidos entre Tareas y Agenda.
export const taskPriorityLabel: Record<number, string> = {
  1: "P1 · Muy baja", 2: "P2 · Baja", 3: "P3 · Media", 4: "P4 · Alta", 5: "P5 · Máxima",
};
export const taskPriorityCard: Record<number, string> = {
  1: "border-l-4 border-l-slate-400 bg-slate-50 dark:bg-slate-900/30",
  2: "border-l-4 border-l-sky-500 bg-sky-50 dark:bg-sky-900/20",
  3: "border-l-4 border-l-emerald-500 bg-emerald-50 dark:bg-emerald-900/20",
  4: "border-l-4 border-l-amber-500 bg-amber-50 dark:bg-amber-900/20",
  5: "border-l-4 border-l-red-600 bg-red-50 dark:bg-red-900/20",
};
