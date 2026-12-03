export function meaningPages(text, limit = 120) {
  const parts = [""];
  for (const word of text.split(" ")) {
    const index = parts.length - 1;
    if (parts[index] && (parts[index] + " " + word).length > limit)
      parts.push(word);
    else parts[index] += (parts[index] ? " " : "") + word;
  }
  return parts;
}