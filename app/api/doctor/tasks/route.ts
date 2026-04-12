import { NextRequest, NextResponse } from 'next/server';

import { DoctorAuthError, requireAuthenticatedDoctorFromRequest } from '@/src/features/doctor/lib/doctorAuth';
import {
  createDoctorPersonalTask,
  listDoctorPersonalTasks,
  updateDoctorPersonalTaskCompletion,
  type DoctorPersonalTask,
} from '@/src/features/doctor/lib/doctorPersonalTasks';

type DoctorTasksResponse =
  | { tasks: DoctorPersonalTask[] }
  | { task: DoctorPersonalTask }
  | { error: string };

export async function GET(
  request: NextRequest
): Promise<NextResponse<DoctorTasksResponse>> {
  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const tasks = await listDoctorPersonalTasks(user.id);

    return NextResponse.json({ tasks }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading personal doctor tasks:', error);

    if (error instanceof DoctorAuthError) {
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
): Promise<NextResponse<DoctorTasksResponse>> {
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
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const task = await createDoctorPersonalTask({
      doctorUserId: user.id,
      title: body.title.trim(),
      notes: typeof body.notes === 'string' ? body.notes : null,
    });

    return NextResponse.json({ task }, { status: 201 });
  } catch (error) {
    console.error('Unexpected error while creating personal doctor task:', error);

    if (error instanceof DoctorAuthError) {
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
): Promise<NextResponse<DoctorTasksResponse>> {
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
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const task = await updateDoctorPersonalTaskCompletion({
      doctorUserId: user.id,
      taskId: body.task_id.trim(),
      completed: body.completed,
    });

    return NextResponse.json({ task }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while updating personal doctor task:', error);

    if (error instanceof DoctorAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
