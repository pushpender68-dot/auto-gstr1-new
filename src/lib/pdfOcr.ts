// OCR is intentionally an explicit opt-in fallback because it downloads a sizeable language model.
export async function recognizePdfPage(_canvas: HTMLCanvasElement): Promise<string> {
  throw new Error("OCR is not included in this build yet. Add a language pack and review OCR output before using it for tax filing.");
}
