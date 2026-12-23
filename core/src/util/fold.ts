const folded = new Map<string, string>();

function foldLetter(letter: string): string {
  let plain = folded.get(letter);
  if (plain === undefined) {
    plain = letter.normalize("NFD").replace(/\p{M}/gu, "");
    folded.set(letter, plain);
  }
  return plain;
}

export function foldText(text: string): string {
  return text.toLowerCase().replace(/\P{ASCII}/gu, foldLetter);
}
