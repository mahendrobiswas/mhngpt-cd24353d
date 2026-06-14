export async function editImage(prompt: string, imageDataUrl: string) {
  const res = await fetch("/api/edit-image", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, imageDataUrl }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(detail || `Image edit failed (${res.status})`);
  }

  const json = (await res.json()) as { imageUrl?: string };
  if (!json.imageUrl) throw new Error("Image edit returned no image");
  return json.imageUrl;
}