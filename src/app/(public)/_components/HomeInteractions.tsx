"use client";

import { useState } from "react";

type Idea = { label: string; description: string };
type TerminalCommand = { command: string; output: string };

export function HomeIdeaPicker({ ideas }: { ideas: readonly Idea[] }) {
  const [selected, setSelected] = useState(0);
  const activeIdea = ideas[selected] ?? ideas[0];
  if (!activeIdea) return null;

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {ideas.map((idea, index) => (
          <button
            key={idea.label}
            type="button"
            aria-pressed={selected === index}
            onClick={() => setSelected(index)}
            className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors ${selected === index ? "border-gblue bg-gblue text-on-blue" : "border-line bg-card text-ink hover:bg-wash"}`}
          >
            {idea.label}
          </button>
        ))}
      </div>
      <p className="mt-4 min-h-12 max-w-2xl text-mute" aria-live="polite">
        {activeIdea.description}
      </p>
    </div>
  );
}

export function HomeTerminal({
  commands,
  eventOutput,
}: {
  commands: readonly TerminalCommand[];
  eventOutput: string;
}) {
  const [command, setCommand] = useState("");
  const [output, setOutput] = useState("Type help and press Enter.");

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = command.trim().toLowerCase();
    if (!value) return;
    if (value === "clear") {
      setOutput("");
      setCommand("");
      return;
    }
    const result =
      value === "events"
        ? eventOutput
        : commands.find((item) => item.command === value)?.output ??
          "Unknown command. Type help to see available commands.";
    setOutput(`> ${value}\n${result}`);
    setCommand("");
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-ink text-on-ink">
      <div className="flex items-center gap-2 border-b border-on-ink/15 px-4 py-3">
        <span className="size-2 rounded-full bg-gred" />
        <span className="size-2 rounded-full bg-gyellow" />
        <span className="size-2 rounded-full bg-ggreen" />
        <span className="ml-2 text-xs text-on-ink/70">gdg-dbuu — terminal</span>
      </div>
      <div className="p-4 sm:p-5">
        <pre
          aria-live="polite"
          className="min-h-20 whitespace-pre-wrap font-mono text-sm leading-relaxed"
        >
          {output}
        </pre>
        <form onSubmit={submit} className="mt-4 flex items-center gap-2">
          <label htmlFor="home-terminal-command" className="font-mono text-gblue">
            &gt;
          </label>
          <input
            id="home-terminal-command"
            value={command}
            onChange={(event) => setCommand(event.target.value)}
            autoComplete="off"
            spellCheck={false}
            aria-label="Terminal command"
            placeholder="Type help"
            className="min-w-0 flex-1 border-0 bg-transparent font-mono text-sm text-on-ink placeholder:text-on-ink/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gblue"
          />
          <button
            type="submit"
            className="rounded-full border border-on-ink/25 px-3 py-1.5 text-xs text-on-ink hover:bg-on-ink/10"
          >
            Run
          </button>
        </form>
      </div>
    </div>
  );
}
