// Odbornosti ze zadání (AI vybírá jednu z nich, uživatel může změnit).
export const SPECIALTIES = {
  praktik: "Praktický lékař",
  chirurgie: "Chirurgie",
  neurologie: "Neurologie",
  ortopedie: "Ortopedie",
  rehabilitace: "Rehabilitace",
  interna: "Interna",
  gynekologie: "Gynekologie",
  ocni: "Oční",
  orl: "ORL",
  zubni: "Zubní",
  jine: "Jiné",
} as const;

export type Specialty = keyof typeof SPECIALTIES;

export function specialtyLabel(value: string | null) {
  return value && value in SPECIALTIES ? SPECIALTIES[value as Specialty] : "Neuvedeno";
}
