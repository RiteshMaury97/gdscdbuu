import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/server";
import { canAccessPersonalTodos } from "@/lib/role-access";
import { listPersonalTodos } from "@/lib/tasks.server";
import TodoManager from "./_components/TodoManager";

export const metadata = { title: "Personal todo" };
export const dynamic = "force-dynamic";
export default async function PersonalTodoPage() {
  const user = await requireUser();
  if (!canAccessPersonalTodos(user.role)) redirect("/forbidden");
  const todos = await listPersonalTodos(user.uid);
  return (
    <main className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-7 lg:py-10">
      <header className="overflow-hidden rounded-2xl border border-line bg-card">
        <div aria-hidden="true" className="flex h-1">
          <span className="flex-1 bg-gblue" />
          <span className="flex-1 bg-gred" />
          <span className="flex-1 bg-gyellow" />
          <span className="flex-1 bg-ggreen" />
        </div>
        <div className="px-5 py-6 sm:px-8 sm:py-8">
          <p className="text-sm font-medium text-gblue">
            Personal productivity
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            My todo list
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-mute sm:text-base">
            Keep track of your own next steps, deadlines and progress.
          </p>
        </div>
      </header>
      <TodoManager initialTodos={todos} />
    </main>
  );
}
