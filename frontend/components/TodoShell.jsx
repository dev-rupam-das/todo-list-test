"use client";

import { useDeferredValue, useEffect, useRef, useState } from "react";
import { useSocket } from "@/hooks/useSocket";
import { REALTIME_EVENTS } from "@/lib/realtime-events";
import { removeTodo, upsertTodo } from "@/lib/todo-client";
import { todoApi } from "@/lib/api/todoApi";
import ConfirmDialog from "./ConfirmDialog";
import EmptyState from "./EmptyState";
import SkeletonList from "./SkeletonList";
import TodoFilters from "./TodoFilters";
import TodoForm from "./TodoForm";
import TodoList from "./TodoList";
import ToastStack from "./ToastStack";
import styles from "./TodoShell.module.css";

const timeFormatter = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  second: "2-digit",
});

function getScopeOptions(isAdmin) {
  if (isAdmin) {
    return [
      { value: "all", label: "All todos" },
      { value: "personal", label: "Personal" },
      { value: "global", label: "Global" },
    ];
  }

  return [
    { value: "personal", label: "Personal Todos" },
    { value: "global", label: "Global Todos" },
  ];
}

function getSocketStatusLabel(status) {
  if (status === "connected") {
    return "Live sync connected";
  }

  if (status === "connecting") {
    return "Live sync connecting";
  }

  if (status === "reconnecting") {
    return "Live sync reconnecting";
  }

  if (status === "disconnected") {
    return "Live sync disconnected";
  }

  if (status === "error") {
    return "Live sync unavailable";
  }

  if (status === "disabled") {
    return "Live sync disabled";
  }

  return "Live sync idle";
}

export default function TodoShell({
  currentUser,
  defaultScope = "personal",
  heading = "Todo board",
  subtitle = "Control center",
  showScopeTabs = true,
  lockedType = "",
}) {
  const isAdmin = currentUser.role === "admin";
  const scopeOptions = getScopeOptions(isAdmin);
  const typeOptions = lockedType
    ? []
    : [
        { value: "personal", label: "Personal" },
        { value: "global", label: "Global" },
      ];

  const [todos, setTodos] = useState([]);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    type: lockedType || (defaultScope === "all" ? "global" : defaultScope),
  });
  const [scope, setScope] = useState(defaultScope);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [isFetching, setIsFetching] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingTodo, setEditingTodo] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [processingId, setProcessingId] = useState("");
  const [toasts, setToasts] = useState([]);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const deferredSearch = useDeferredValue(search);
  const { socket, status: socketStatus } = useSocket({
    enabled: Boolean(currentUser?.id),
  });

  const syncInFlightRef = useRef(false);
  const previousSocketStatusRef = useRef("idle");

  const total = todos.length;
  const completed = todos.filter((todo) => todo.completed).length;
  const active = total - completed;
  const stats = {
    total,
    active,
    completed,
    completionRate: total ? Math.round((completed / total) * 100) : 0,
  };

  const visibilityOptions = {
    scope,
    filter,
    search: deferredSearch,
    user: currentUser,
  };

  function showToast(type, message) {
    const id = crypto.randomUUID();

    setToasts((current) => [...current, { id, type, message }]);

    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
    }, 3200);
  }

  async function fetchTodos({
    showLoader = true,
    notifyOnError = true,
  } = {}) {
    if (syncInFlightRef.current) {
      return;
    }

    try {
      syncInFlightRef.current = true;

      if (showLoader) {
        setIsFetching(true);
      }

      const params = new URLSearchParams({
        filter,
        search: deferredSearch,
        scope,
      });

      const result = await todoApi.getTodos(params, { cache: "no-store" });
      setTodos(result.data);
      setLastSyncedAt(new Date());
    } catch (error) {
      if (notifyOnError) {
        showToast("error", error.message || "Unable to load todos.");
      }
    } finally {
      syncInFlightRef.current = false;

      if (showLoader) {
        setIsFetching(false);
      }
    }
  }

  function applyTodoUpsert(incomingTodo) {
    setTodos((current) => upsertTodo(current, incomingTodo, visibilityOptions));
    setLastSyncedAt(new Date());
  }

  function applyTodoRemoval(todoId) {
    setTodos((current) => removeTodo(current, todoId));
    setLastSyncedAt(new Date());
  }

  useEffect(() => {
    fetchTodos({
      showLoader: true,
      notifyOnError: true,
    });

    return () => {
      syncInFlightRef.current = false;
    };
  }, [scope, filter, deferredSearch]);

  useEffect(() => {
    if (!socket) {
      return;
    }

    function handleTodoCreated(payload) {
      if (payload?.todo) {
        applyTodoUpsert(payload.todo);
      }
    }

    function handleTodoUpdated(payload) {
      if (payload?.todo) {
        applyTodoUpsert(payload.todo);
      }
    }

    function handleTodoDeleted(payload) {
      if (payload?.todo?._id) {
        applyTodoRemoval(payload.todo._id);
      }
    }

    function handleResyncRequired() {
      fetchTodos({
        showLoader: false,
        notifyOnError: false,
      });
    }

    socket.on(REALTIME_EVENTS.PERSONAL_CREATED, handleTodoCreated);
    socket.on(REALTIME_EVENTS.PERSONAL_UPDATED, handleTodoUpdated);
    socket.on(REALTIME_EVENTS.PERSONAL_DELETED, handleTodoDeleted);
    socket.on(REALTIME_EVENTS.GLOBAL_CREATED, handleTodoCreated);
    socket.on(REALTIME_EVENTS.GLOBAL_UPDATED, handleTodoUpdated);
    socket.on(REALTIME_EVENTS.GLOBAL_DELETED, handleTodoDeleted);
    socket.on(REALTIME_EVENTS.TODOS_RESYNC_REQUIRED, handleResyncRequired);

    return () => {
      socket.off(REALTIME_EVENTS.PERSONAL_CREATED, handleTodoCreated);
      socket.off(REALTIME_EVENTS.PERSONAL_UPDATED, handleTodoUpdated);
      socket.off(REALTIME_EVENTS.PERSONAL_DELETED, handleTodoDeleted);
      socket.off(REALTIME_EVENTS.GLOBAL_CREATED, handleTodoCreated);
      socket.off(REALTIME_EVENTS.GLOBAL_UPDATED, handleTodoUpdated);
      socket.off(REALTIME_EVENTS.GLOBAL_DELETED, handleTodoDeleted);
      socket.off(REALTIME_EVENTS.TODOS_RESYNC_REQUIRED, handleResyncRequired);
    };
  }, [socket, scope, filter, deferredSearch, currentUser]);

  useEffect(() => {
    const previousStatus = previousSocketStatusRef.current;

    if (
      socketStatus === "connected" &&
      (previousStatus === "reconnecting" ||
        previousStatus === "disconnected" ||
        previousStatus === "error")
    ) {
      fetchTodos({
        showLoader: false,
        notifyOnError: false,
      });
    }

    previousSocketStatusRef.current = socketStatus;
  }, [socketStatus, scope, filter, deferredSearch]);

  useEffect(() => {
    if (!editingTodo) {
      const nextType =
        lockedType ||
        (scope === "all"
          ? currentUser.role === "admin"
            ? "global"
            : "personal"
          : scope);

      setFormData((current) => {
        if (current.type === nextType) {
          return current;
        }

        return { ...current, type: nextType };
      });
    }
  }, [scope, editingTodo, lockedType, currentUser.role]);

  function resetForm(nextType) {
    setFormData({
      title: "",
      description: "",
      type: nextType || lockedType || (scope === "all" ? "global" : scope),
    });
  }

  function onFieldChange(event) {
    const { name, value } = event.target;

    if (lockedType && name === "type") {
      return;
    }

    setFormData((current) => ({ ...current, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    try {
      setIsSubmitting(true);

      let result;
      if (editingTodo) {
        result = await todoApi.updateTodo(editingTodo._id, formData);
      } else {
        result = await todoApi.createTodo(formData);
      }

      applyTodoUpsert(result.data);
      resetForm();
      setEditingTodo(null);
      showToast("success", editingTodo ? "Todo updated." : "Todo created.");
    } catch (error) {
      showToast("error", error.message || "Unable to save todo.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function beginEdit(todo) {
    if (!todo.permissions?.canEdit) {
      showToast("error", "You cannot edit this todo.");
      return;
    }

    setEditingTodo(todo);
    setFormData({
      title: todo.title,
      description: todo.description || "",
      type: lockedType || todo.type,
    });
  }

  function cancelEdit() {
    setEditingTodo(null);
    resetForm();
  }

  async function toggleCompleted(todo) {
    if (!todo.permissions?.canEdit) {
      showToast("error", "You cannot update this todo.");
      return;
    }

    try {
      setProcessingId(todo._id);

      const result = await todoApi.updateTodo(todo._id, {
        completed: !todo.completed,
      });

      applyTodoUpsert(result.data);
      showToast(
        "success",
        result.data.completed ? "Todo marked complete." : "Todo moved back to active."
      );
    } catch (error) {
      showToast("error", error.message || "Unable to update todo.");
    } finally {
      setProcessingId("");
    }
  }

  async function deleteTodo() {
    if (!pendingDelete) {
      return;
    }

    try {
      setProcessingId(pendingDelete._id);

      await todoApi.deleteTodo(pendingDelete._id);

      applyTodoRemoval(pendingDelete._id);
      showToast("success", "Todo deleted.");
      setPendingDelete(null);
    } catch (error) {
      showToast("error", error.message || "Unable to delete todo.");
    } finally {
      setProcessingId("");
    }
  }

  return (
    <>
      <ToastStack toasts={toasts} />

      <section className={styles.layout}>
        <div className={styles.leftColumn}>
          <article className={styles.editorCard}>
            <div className={styles.cardHeader}>
              <div>
                <span className={styles.label}>Write mode</span>
                <h2>{editingTodo ? "Edit task" : "Create a new task"}</h2>
                <p className={styles.helperText}>
                  {isAdmin
                    ? "Admins can create and manage both personal and global work."
                    : "Users can manage personal work privately and global work collaboratively."}
                </p>
              </div>
            </div>

            <TodoForm
              formData={formData}
              isSubmitting={isSubmitting}
              isEditing={Boolean(editingTodo)}
              typeOptions={typeOptions}
              onFieldChange={onFieldChange}
              onSubmit={handleSubmit}
              onCancel={cancelEdit}
            />
          </article>

          <article className={styles.summaryCard}>
            <div className={styles.cardHeader}>
              <div>
                <span className={styles.label}>Performance</span>
                <h2>Visible workload</h2>
              </div>
            </div>

            <div className={styles.statsGrid}>
              <div className={styles.statBox}>
                <span>Total</span>
                <strong>{stats.total}</strong>
              </div>
              <div className={styles.statBox}>
                <span>Active</span>
                <strong>{stats.active}</strong>
              </div>
              <div className={styles.statBox}>
                <span>Completed</span>
                <strong>{stats.completed}</strong>
              </div>
              <div className={styles.progressBox}>
                <span>Completion</span>
                <strong>{stats.completionRate}%</strong>
                <div className={styles.progressTrack}>
                  <div
                    className={styles.progressFill}
                    style={{ width: `${stats.completionRate}%` }}
                  />
                </div>
              </div>
            </div>
          </article>
        </div>

        <div className={styles.rightColumn}>
          <article className={styles.boardCard}>
            {showScopeTabs ? (
              <div className={styles.scopeTabs}>
                {scopeOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={scope === option.value ? styles.activeScopeTab : styles.scopeTab}
                    onClick={() => setScope(option.value)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            ) : null}

            <TodoFilters
              filter={filter}
              search={search}
              onFilterChange={setFilter}
              onSearchChange={setSearch}
            />

            <div className={styles.boardHeading}>
              <div className={styles.boardHeadingTop}>
                <span className={styles.label}>{subtitle}</span>
                <span className={styles.syncMeta}>
                  {getSocketStatusLabel(socketStatus)}
                  {lastSyncedAt ? ` - Last sync ${timeFormatter.format(lastSyncedAt)}` : ""}
                </span>
              </div>
              <h2>{heading}</h2>
            </div>

            {isFetching ? (
              <SkeletonList />
            ) : todos.length === 0 ? (
              <EmptyState
                title="No matching tasks"
                description="Either nothing exists in this scope yet, or your filters are too narrow."
              />
            ) : (
              <TodoList
                todos={todos}
                processingId={processingId}
                onDelete={setPendingDelete}
                onEdit={beginEdit}
                onToggleCompleted={toggleCompleted}
              />
            )}
          </article>
        </div>
      </section>

      <ConfirmDialog
        isOpen={Boolean(pendingDelete)}
        isLoading={processingId === pendingDelete?._id}
        title="Delete task?"
        description={`You're about to permanently remove "${pendingDelete?.title || ""}". This action cannot be undone.`}
        confirmLabel="Delete task"
        onCancel={() => setPendingDelete(null)}
        onConfirm={deleteTodo}
      />
    </>
  );
}
