import type { TranscriptImportResponse } from '../types';

async function fileToBase64(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  let binary = '';
  const bytes = new Uint8Array(arrayBuffer);
  const chunkSize = 0x8000;

  for (let index = 0; index < bytes.length; index += chunkSize) {
    const chunk = bytes.subarray(index, index + chunkSize);
    binary += String.fromCharCode(...chunk);
  }

  return btoa(binary);
}

export async function importTranscriptFile(file: File): Promise<TranscriptImportResponse> {
  const response = await fetch('/api/transcript/import', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      filename: file.name,
      mimeType: file.type || 'application/octet-stream',
      contentBase64: await fileToBase64(file),
    }),
  });

  if (!response.ok) {
    const contentType = response.headers.get('content-type') || '';

    if (contentType.includes('application/json')) {
      const errorBody = (await response.json()) as { detail?: string };
      throw new Error(errorBody.detail || 'SchedulerSync could not import that transcript file.');
    }

    throw new Error((await response.text()) || 'SchedulerSync could not import that transcript file.');
  }

  return (await response.json()) as TranscriptImportResponse;
}
