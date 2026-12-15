import { Component, input, model, signal } from '@angular/core';

const ACCEPT = '.pdf,.docx,.pptx,.txt,.md,.json';

@Component({
  selector: 'app-file-drop',
  template: `
    <label
      class="drop"
      [class.over]="over()"
      (dragover)="$event.preventDefault(); over.set(true)"
      (dragleave)="over.set(false)"
      (drop)="onDrop($event)"
    >
      <input type="file" multiple [accept]="accept" (change)="onPick($event)" [disabled]="disabled()" />
      <strong>Arrastra tus documentos aquí</strong>
      <span class="subtle">o haz clic para elegirlos · PDF, Word, PowerPoint, TXT, Markdown o banco JSON</span>
    </label>
    @if (files().length) {
      <ul class="files">
        @for (f of files(); track f.name + f.size; let i = $index) {
          <li>
            <span class="name">{{ f.name }}</span>
            <span class="subtle">{{ size(f.size) }}</span>
            <button type="button" class="btn ghost sm" (click)="remove(i)" [disabled]="disabled()" aria-label="Quitar archivo">✕</button>
          </li>
        }
      </ul>
    }
  `,
  styles: `
    .drop {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      text-align: center;
      padding: 32px 16px;
      border: 2px dashed var(--border);
      border-radius: var(--radius);
      background: var(--surface-2);
      cursor: pointer;
      transition:
        border-color 0.15s,
        background 0.15s;
      &.over,
      &:hover {
        border-color: var(--accent);
        background: var(--accent-soft);
      }
      input {
        position: absolute;
        inset: 0;
        opacity: 0;
        cursor: pointer;
      }
    }
    .files {
      list-style: none;
      padding: 0;
      margin: 12px 0 0;
      display: flex;
      flex-direction: column;
      gap: 6px;
      li {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 6px 6px 6px 12px;
        border: 1px solid var(--border);
        border-radius: var(--radius-sm);
        background: var(--surface);
      }
      .name {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-weight: 500;
      }
      .sm {
        min-height: 30px;
        padding: 0 10px;
      }
    }
  `,
})
export class FileDrop {
  readonly files = model<File[]>([]);
  readonly disabled = input(false);
  protected readonly over = signal(false);
  protected readonly accept = ACCEPT;

  protected onDrop(e: DragEvent) {
    e.preventDefault();
    this.over.set(false);
    if (this.disabled()) return;
    this.add(Array.from(e.dataTransfer?.files ?? []));
  }

  protected onPick(e: Event) {
    const input = e.target as HTMLInputElement;
    this.add(Array.from(input.files ?? []));
    input.value = '';
  }

  protected remove(i: number) {
    this.files.update((f) => f.filter((_, idx) => idx !== i));
  }

  private add(list: File[]) {
    const allowed = ACCEPT.split(',');
    const valid = list.filter((f) => allowed.some((ext) => f.name.toLowerCase().endsWith(ext)));
    this.files.update((cur) => [...cur, ...valid.filter((v) => !cur.some((c) => c.name === v.name && c.size === v.size))]);
  }

  protected size(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  }
}
