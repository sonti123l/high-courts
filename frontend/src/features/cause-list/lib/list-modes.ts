export type ListMode = "entire" | "case" | "advocate";

export const LIST_MODES: { id: ListMode; label: string; ready: boolean }[] = [
  { id: "entire", label: "Entire cause list", ready: true },
  // { id: "case", label: "Case wise", ready: false },
  // { id: "advocate", label: "Advocate wise", ready: false },
];
