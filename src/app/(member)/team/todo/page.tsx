import { requireUser } from "@/lib/auth/server";
import { listPersonalTodos } from "@/lib/tasks.server";
import TodoManager from "./_components/TodoManager";

export const metadata = { title: "Personal todo" };
export const dynamic = "force-dynamic";
export default async function PersonalTodoPage() {
  const user = await requireUser();
  const todos = await listPersonalTodos(user.uid);
  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-7">
      <header>
        <p className="text-sm font-medium text-gblue">Personal productivity</p>
        <h1 className="mt-1 text-3xl font-semibold text-ink">My todo list</h1>
      </header>
      <TodoManager initialTodos={todos} />
    </main>
  );
}
