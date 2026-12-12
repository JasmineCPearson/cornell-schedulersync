import type { PlanningRequest, PlanningResponse } from '../types';

export async function planSchedule(payload: PlanningRequest): Promise<PlanningResponse> {
  const response = await fetch('/api/plan', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const contentType = response.headers.get('content-type') || '';

    if (contentType.includes('application/json')) {
      const errorBody = (await response.json()) as { detail?: string };
      throw new Error(errorBody.detail || 'The planner API could not build a draft right now.');
    }

    throw new Error((await response.text()) || 'The planner API could not build a draft right now.');
  }

  return (await response.json()) as PlanningResponse;
}
