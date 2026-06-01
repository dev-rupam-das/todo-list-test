import { getTodoRealtimeEventName, getTodoRealtimeRooms, REALTIME_EVENTS } from "./realtime-events.js";
import { emitToRooms } from "./socketServer.js";

export async function publishTodoMutation(todo, action, actor) {
  const eventName = getTodoRealtimeEventName(action, todo.type);
  const rooms = [...new Set(getTodoRealtimeRooms(todo))];

  emitToRooms(rooms, eventName, {
    todo,
    actorId: actor.id,
    actorRole: actor.role,
    action,
    occurredAt: new Date().toISOString(),
  });
}

export async function publishResyncSignal(room, reason = "external-change") {
  emitToRooms([room], REALTIME_EVENTS.TODOS_RESYNC_REQUIRED, {
    reason,
    occurredAt: new Date().toISOString(),
  });
}
