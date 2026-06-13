import { NextRequest, NextResponse } from 'next/server';

import { HealerAuthError, requireAuthenticatedHealerFromRequest } from '@/src/features/healer/lib/healerAuth';
import {
  createHealerPersonalTask,
  listHealerPersonalTasks,
  updateHealerPersonalTaskCompletion,
  type HealerPersonalTask,
} from '@/src/features/healer/lib/healerPersonalTasks';

type HealerTasksResponse =
  | { tasks: HealerPersonalTask[] }
  | { task: HealerPersonalTask }
  | { error: string };

export async function GET(
  request: NextRequest
): Promise<NextResponse<HealerTasksResponse>> {
  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const tasks = await listHealerPersonalTasks(user.id);

    return NextResponse.json({ tasks }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading personal healer tasks:', error);

    if (error instanceof HealerAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest
): Promise<NextResponse<HealerTasksResponse>> {
  let body: {
    title?: unknown;
    notes?: unknown;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (typeof body.title !== 'string' || body.title.trim().length === 0) {
    return NextResponse.json({ error: 'Task title is required.' }, { status: 400 });
  }

  if (body.title.trim().length > 180) {
    return NextResponse.json(
      { error: 'Task title must be 180 characters or fewer.' },
      { status: 400 }
    );
  }

  if (body.notes !== undefined && body.notes !== null && typeof body.notes !== 'string') {
    return NextResponse.json({ error: 'Task notes must be text.' }, { status: 400 });
  }

  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const task = await createHealerPersonalTask({
      healerUserId: user.id,
      title: body.title.trim(),
      notes: typeof body.notes === 'string' ? body.notes : null,
    });

    return NextResponse.json({ task }, { status: 201 });
  } catch (error) {
    console.error('Unexpected error while creating personal healer task:', error);

    if (error instanceof HealerAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest
): Promise<NextResponse<HealerTasksResponse>> {
  let body: {
    task_id?: unknown;
    completed?: unknown;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (typeof body.task_id !== 'string' || body.task_id.trim().length === 0) {
    return NextResponse.json({ error: 'A valid task id is required.' }, { status: 400 });
  }

  if (typeof body.completed !== 'boolean') {
    return NextResponse.json({ error: 'Task completed state is required.' }, { status: 400 });
  }

  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const task = await updateHealerPersonalTaskCompletion({
      healerUserId: user.id,
      taskId: body.task_id.trim(),
      completed: body.completed,
    });

    return NextResponse.json({ task }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while updating personal healer task:', error);

    if (error instanceof HealerAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
