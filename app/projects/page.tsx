import { Plus } from "lucide-react";
import { Card, PageHeader, Empty, Badge } from "@/components/ui";
import { TaskCheck } from "@/components/TaskCheck";
import { ConfirmButton } from "@/components/ConfirmButton";
import { getSettings } from "@/lib/settings";
import { getProjectsPage, type Project, type Task } from "@/lib/modules/projects/queries";
import {
  addProject, addReminder, deleteProject, deleteTask, setProjectDone, updateProject, updateTask,
} from "@/app/actions";

export const dynamic = "force-dynamic";

type Opt = { id: number; name: string };

function ProjectSelect({ projects, value }: { projects: Opt[]; value?: number | null }) {
  return (
    <select name="project" defaultValue={value ?? ""} className="field">
      <option value="">No project</option>
      {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
    </select>
  );
}

function TaskRow({ task, projects, tz, locale }: { task: Task; projects: Opt[]; tz: string; locale: string }) {
  const parts = task.dueAt
    ? Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(task.dueAt).map((p) => [p.type, p.value]))
    : null;
  const dueValue = parts ? `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}` : "";
  const dueLabel = task.dueAt
    ? new Intl.DateTimeFormat(locale, { timeZone: tz, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(task.dueAt)
    : null;
  return (
    <li>
      <details className="group">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden">
          <span onClick={(e) => e.stopPropagation()}><TaskCheck id={task.id} title={task.title} done={task.done} /></span>
          <span className={`min-w-0 flex-1 truncate text-sm font-medium ${task.done ? "text-ink-3 line-through" : ""}`}>{task.title}</span>
          {dueLabel && <span className="tabular text-xs text-ink-2">{dueLabel}</span>}
          <span className="sr-only">Edit</span>
        </summary>
        <form action={updateTask} className="mb-3 flex flex-wrap items-end gap-2 pl-9">
          <input type="hidden" name="id" value={task.id} />
          <label className="min-w-40 flex-1"><span className="label">Task</span><input name="title" defaultValue={task.title} className="field" required /></label>
          <label className="flex-1 sm:flex-none"><span className="label">Due</span><input name="due" type="datetime-local" defaultValue={dueValue} className="field" /></label>
          <label className="flex-1 sm:flex-none"><span className="label">Project</span><ProjectSelect projects={projects} value={task.projectId} /></label>
          <button className="btn">Save</button>
        </form>
        <div className="mb-3 pl-9">
          <ConfirmButton action={deleteTask.bind(null, task.id)} message="Delete this task?" className="btn btn-ghost">Delete</ConfirmButton>
        </div>
      </details>
    </li>
  );
}

function AddTask({ projectId }: { projectId: number }) {
  return (
    <form action={addReminder} className="mt-3 flex flex-wrap items-end gap-2 border-t border-hairline pt-3">
      <input type="hidden" name="project" value={projectId} />
      <label className="min-w-40 flex-1"><span className="label">New task</span><input name="title" className="field" required /></label>
      <label className="flex-1 sm:flex-none"><span className="label">Due (optional)</span><input name="due" type="datetime-local" className="field" /></label>
      <button className="btn">Add task</button>
    </form>
  );
}

function ProjectSettings({ project }: { project: Project }) {
  return (
    <details className="mt-3 border-t border-hairline">
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">Project settings</summary>
      <form action={updateProject} className="space-y-3 pb-3">
        <input type="hidden" name="id" value={project.id} />
        <label className="block"><span className="label">Name</span><input name="name" defaultValue={project.name} className="field" required /></label>
        <label className="block"><span className="label">Notes</span><textarea name="notes" defaultValue={project.notes ?? ""} rows={4} className="field" /></label>
        <button className="btn">Save</button>
      </form>
      <div className="flex flex-wrap gap-2 pb-3">
        <form action={setProjectDone.bind(null, project.id, true)}><button className="btn btn-ghost">Mark done</button></form>
        <ConfirmButton action={deleteProject.bind(null, project.id)} message={`Delete "${project.name}"? Its tasks will be deleted too.`} className="btn btn-ghost">Delete</ConfirmButton>
      </div>
    </details>
  );
}

export default async function ProjectsPage() {
  const s = await getSettings();
  const { open, done, loose } = await getProjectsPage();
  const options = open.map((p) => ({ id: p.id, name: p.name }));
  const row = (t: Task) => <TaskRow key={t.id} task={t} projects={options} tz={s.timezone} locale={s.locale} />;

  return (
    <>
      <PageHeader title="Projects" action={
        <form action={addProject} className="flex items-center gap-2">
          <input name="name" aria-label="New project name" placeholder="Project name" className="field" required />
          <button className="btn"><Plus size={16} aria-hidden /> New project</button>
        </form>
      } />
      <div className="space-y-6">
        {open.map((p) => {
          const ticked = p.tasks.filter((t) => t.done).length;
          return (
            <Card key={p.id} title={p.name} action={<Badge tone={p.tasks.length && ticked === p.tasks.length ? "good" : "neutral"}>{ticked}/{p.tasks.length}</Badge>}>
              {p.notes && <p className="mb-3 max-w-[70ch] whitespace-pre-wrap text-sm text-ink-2">{p.notes}</p>}
              {p.tasks.length ? <ul className="divide-hair">{p.tasks.map(row)}</ul> : <Empty>No tasks yet</Empty>}
              <AddTask projectId={p.id} />
              <ProjectSettings project={p} />
            </Card>
          );
        })}
        <Card title="No project">
          {loose.length ? <ul className="divide-hair">{loose.map(row)}</ul> : <Empty>No loose tasks</Empty>}
        </Card>
        {done.length > 0 && (
          <details className="border-t-2 border-ink">
            <summary className="flex min-h-11 cursor-pointer items-center text-base font-bold">Done projects ({done.length})</summary>
            <ul className="divide-hair">
              {done.map((p) => (
                <li key={p.id} className="flex min-h-11 items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-sm font-medium">{p.name} <span className="muted text-xs">{p.tasks.filter((t) => t.done).length}/{p.tasks.length}</span></span>
                  <form action={setProjectDone.bind(null, p.id, false)}><button className="btn btn-ghost btn-sm">Reopen</button></form>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </>
  );
}
