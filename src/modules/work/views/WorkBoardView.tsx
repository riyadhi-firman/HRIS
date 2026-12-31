import React from 'react';
import { Pencil, Trash2, Users } from 'lucide-react';
import { Division, WorkTask, WorkTaskStatus } from '../../../types';
import { formatDisplayDateID } from '../../../utils/date';
import { BOARD_COLUMNS, PRIORITY_STYLE } from '../workScheduleConfig';

interface WorkBoardViewProps {
  filteredTasks: WorkTask[];
  postponedTasks: WorkTask[];
  divisionMap: Map<string, Division>;
  draggingTaskId: string | null;
  dropColumn: WorkTaskStatus | null;
  onSetDraggingTaskId: (id: string | null) => void;
  onSetDropColumn: (status: WorkTaskStatus | null) => void;
  onUpdateWorkTaskStatus: (id: string, status: WorkTaskStatus) => void;
  onDeleteWorkTask: (id: string) => void;
  onEditTask: (task: WorkTask) => void;
  isTaskOverdue: (task: WorkTask) => boolean;
  renderCustomerCell: (task: WorkTask) => React.ReactNode;
  renderTeam: (assigneeIds: string[]) => React.ReactNode;
  renderToolsMaterials: (toolsText: string) => React.ReactNode;
}

export const WorkBoardView: React.FC<WorkBoardViewProps> = ({
  filteredTasks,
  postponedTasks,
  divisionMap,
  draggingTaskId,
  dropColumn,
  onSetDraggingTaskId,
  onSetDropColumn,
  onUpdateWorkTaskStatus,
  onDeleteWorkTask,
  onEditTask,
  isTaskOverdue,
  renderCustomerCell,
  renderTeam,
  renderToolsMaterials,
}) => {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {BOARD_COLUMNS.map((colStatus) => {
          const colTasks = filteredTasks.filter((t) => t.status === colStatus);
          const isTarget = dropColumn === colStatus;
          return (
            <div
              key={colStatus}
              onDragOver={(e) => {
                e.preventDefault();
                onSetDropColumn(colStatus);
              }}
              onDragLeave={() => {
                if (dropColumn === colStatus) onSetDropColumn(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const id = e.dataTransfer.getData('text/plain') || draggingTaskId;
                if (id) onUpdateWorkTaskStatus(id, colStatus);
                onSetDraggingTaskId(null);
                onSetDropColumn(null);
              }}
              className={`flex min-h-[260px] flex-col rounded-xl border p-3 transition-colors ${
                isTarget
                  ? 'border-[#163A6C] bg-[#163A6C]/5 ring-2 ring-[#163A6C]/15'
                  : 'border-slate-200 bg-slate-50/70'
              }`}
            >
              <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
                <h3 className="text-xs font-bold text-slate-900">{colStatus}</h3>
                <span className="font-mono text-xs font-bold tabular-nums text-slate-500">
                  {colTasks.length}
                </span>
              </div>

              <div className="flex-1 space-y-2.5">
                {colTasks.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-[11px] text-slate-400">
                    Seret pekerjaan ke sini
                  </p>
                ) : (
                  colTasks.map((task) => {
                    const div = divisionMap.get(task.divisionId);
                    const overdue = isTaskOverdue(task);

                    return (
                      <div
                        key={task.id}
                        draggable
                        onDragStart={(e) => {
                          onSetDraggingTaskId(task.id);
                          e.dataTransfer.setData('text/plain', task.id);
                          e.dataTransfer.effectAllowed = 'move';
                        }}
                        onDragEnd={() => {
                          onSetDraggingTaskId(null);
                          onSetDropColumn(null);
                        }}
                        className={`rounded-lg border border-slate-200 bg-white p-3 shadow-xs transition-opacity ${
                          draggingTaskId === task.id ? 'opacity-40' : ''
                        }`}
                      >
                        <div className="mb-1.5 flex items-start justify-between gap-2">
                          <span
                            className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-semibold ${PRIORITY_STYLE[task.priority]}`}
                          >
                            {task.priority}
                          </span>
                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => onEditTask(task)}
                              title="Edit pekerjaan"
                              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteWorkTask(task.id)}
                              title="Hapus pekerjaan"
                              className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>

                        {task.category && (
                          <p className="mb-0.5 break-words whitespace-normal text-[10px] font-semibold uppercase tracking-wide text-[#163A6C]">
                            {task.category}
                          </p>
                        )}

                        <button
                          type="button"
                          onClick={() => onEditTask(task)}
                          className="break-words whitespace-normal text-left text-xs font-bold leading-snug text-slate-900 hover:text-[#163A6C] cursor-pointer"
                        >
                          {task.title}
                        </button>

                        {div && (
                          <p className="mt-1.5 break-words whitespace-normal text-[10px] font-semibold text-slate-600">
                            <span
                              className="font-mono font-bold"
                              style={{ color: div.color }}
                            >
                              {div.code}
                            </span>{' '}
                            · {div.name}
                          </p>
                        )}

                        {(task.customerName ||
                          task.customerPic ||
                          task.customerAddress ||
                          task.customerService) && (
                          <div className="mt-2 rounded border border-slate-100 bg-slate-50/70 p-2">
                            {renderCustomerCell(task)}
                          </div>
                        )}

                        <div className="mt-2 space-y-1 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
                          <div className="flex items-start gap-1.5">
                            <Users className="mt-0.5 h-3 w-3 shrink-0 text-slate-400" />
                            <span className="min-w-0 flex-1 break-words whitespace-normal leading-snug">
                              {renderTeam(task.assigneeIds)}
                            </span>
                          </div>
                          {task.toolsMaterials && (
                            <div className="break-words whitespace-normal text-[10px] text-slate-600">
                              <p className="font-semibold text-slate-700">Tool/Material:</p>
                              {renderToolsMaterials(task.toolsMaterials)}
                            </div>
                          )}
                          {task.notes && (
                            <p className="break-words whitespace-normal text-[10px] italic text-slate-500">
                              {task.notes}
                            </p>
                          )}
                          <p
                            className={`font-mono text-[10px] tabular-nums ${
                              overdue ? 'font-bold text-red-600' : 'text-slate-500'
                            }`}
                          >
                            {formatDisplayDateID(task.date)}
                            {overdue ? ' (Lewat)' : ''}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {postponedTasks.length > 0 && (
        <section className="rounded-xl border border-rose-200 bg-rose-50/40 p-4">
          <h3 className="mb-2.5 text-xs font-bold text-rose-800">
            Ditunda ({postponedTasks.length})
          </h3>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {postponedTasks.map((task) => (
              <div
                key={task.id}
                className="flex items-start justify-between gap-2 rounded-lg border border-rose-200 bg-white p-3"
              >
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onEditTask(task)}
                    className="break-words whitespace-normal text-left text-xs font-bold text-slate-900 hover:text-[#163A6C] cursor-pointer"
                  >
                    {task.title}
                  </button>
                  <p className="mt-0.5 font-mono text-[10px] tabular-nums text-slate-500">
                    {formatDisplayDateID(task.date)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateWorkTaskStatus(task.id, 'Belum Mulai')}
                  className="shrink-0 rounded border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                >
                  Aktifkan
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
