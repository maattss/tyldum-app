const en = {
  dueDate: "Due date",
  days: (count: number) => `${count} ${count === 1 ? "day" : "days"}`,
};

const no: typeof en = {
  dueDate: "Termin",
  days: (count: number) => `${count} ${count === 1 ? "dag" : "dager"}`,
};

/** Copy shared by the home row and the page. */
export const babyMessages = { en, no };
