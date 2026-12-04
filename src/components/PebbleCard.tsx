import type { DragEvent, KeyboardEvent } from 'react';
import type { TaskItem } from '../types/board';
import { TEAM } from '../data/initialData';
import { Avatar } from './Avatar';
import { OrganicTwig } from './OrganicTwig';

interface PebbleCardProps {
  task: TaskItem;
  onOpen: (taskId: string) => void;
  onDragStart?: (e: DragEvent<HTMLDivElement>, taskId: string) => void;
}

export function PebbleCard({ task, onOpen, onDragStart }: PebbleCardProps) {
  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onOpen(task.id);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      draggable={Boolean(onDragStart)}
      onDragStart={(e) => onDragStart?.(e, task.id)}
      onClick={() => onOpen(task.id)}
      onKeyDown={handleKeyDown}
      className="group rounded-[24px] bg-pebble-card text-on-pebble-card border border-sage-green p-4 shadow-sm flex flex-col gap-2 cursor-pointer transition-transform duration-150 ease-out hover:-translate-y-0.5 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-soft active:scale-[0.99]"
    >
      <header className="flex flex-col gap-1">
        <h3 className="font-title text-[15px] leading-[22px] font-medium text-on-pebble-card text-balance">
          {task.title}
        </h3>
        <p className="font-body text-[12px] leading-[18px] text-pebble-muted">
          {task.subtitle}
        </p>
      </header>

      <div className="pt-1 flex flex-col gap-1">
        <OrganicTwig percent={task.progress} variant="compact" />
        <div className="flex items-center justify-between pt-1">
          <span className="inline-flex items-center gap-1 font-mono text-[11px] leading-[16px] text-pebble-muted tabular-nums">
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              chat_bubble_outline
            </span>
            {task.thread.length}
          </span>

          <div className="flex items-center justify-center">
            {task.assignees.map((memberId, index) => {
              const member = TEAM[memberId];
              return (
                <Avatar
                  key={memberId}
                  member={member}
                  sizeClass="w-7 h-7"
                  borderClass="border border-pebble-card"
                  extraClass={index > 0 ? '-ml-1.5' : ''}
                />
              );
            })}
          </div>

          <span
            className="material-symbols-outlined text-deep-purple text-[20px] transition-transform duration-150 group-hover:scale-110"
            aria-hidden="true"
          >
            {task.icon}
          </span>
        </div>
      </div>
    </div>
  );
}
