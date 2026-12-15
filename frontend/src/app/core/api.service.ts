import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AnswerFeedback,
  AppConfig,
  BankQuestion,
  MaterialDetail,
  MaterialSummary,
  SessionMode,
  SessionResult,
  SessionView,
} from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = '/api';

  config(): Observable<AppConfig> {
    return this.http.get<AppConfig>(`${this.base}/config`);
  }

  materials(): Observable<MaterialSummary[]> {
    return this.http.get<MaterialSummary[]>(`${this.base}/materials`);
  }

  material(id: number): Observable<MaterialDetail> {
    return this.http.get<MaterialDetail>(`${this.base}/materials/${id}`);
  }

  questions(id: number): Observable<BankQuestion[]> {
    return this.http.get<BankQuestion[]>(`${this.base}/materials/${id}/questions`);
  }

  exportUrl(id: number): string {
    return `${this.base}/materials/${id}/export`;
  }

  createMaterial(name: string, description: string, files: File[]): Observable<MaterialDetail> {
    const form = new FormData();
    form.append('name', name);
    if (description) form.append('description', description);
    files.forEach((f) => form.append('files', f, f.name));
    return this.http.post<MaterialDetail>(`${this.base}/materials`, form);
  }

  addDocuments(id: number, files: File[]): Observable<MaterialDetail> {
    const form = new FormData();
    files.forEach((f) => form.append('files', f, f.name));
    return this.http.post<MaterialDetail>(`${this.base}/materials/${id}/documents`, form);
  }

  deleteMaterial(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/materials/${id}`);
  }

  /** `fromSessionId` (solo MISTAKES): repasar las falladas de esa sesión en vez de todas las pendientes. */
  startSession(materialId: number, mode: SessionMode, fromSessionId?: number): Observable<SessionView> {
    return this.http.post<SessionView>(`${this.base}/materials/${materialId}/sessions`, { mode, fromSessionId });
  }

  session(id: number): Observable<SessionView> {
    return this.http.get<SessionView>(`${this.base}/sessions/${id}`);
  }

  answer(sessionId: number, questionId: number, optionId: number): Observable<AnswerFeedback> {
    return this.http.post<AnswerFeedback>(`${this.base}/sessions/${sessionId}/answers`, { questionId, optionId });
  }

  finish(sessionId: number): Observable<SessionResult> {
    return this.http.post<SessionResult>(`${this.base}/sessions/${sessionId}/finish`, {});
  }

  result(sessionId: number): Observable<SessionResult> {
    return this.http.get<SessionResult>(`${this.base}/sessions/${sessionId}/result`);
  }
}

/** Extrae un mensaje legible de un error HTTP (ProblemDetail de Spring). */
export function errorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'No hay conexión con la aplicación. ¿Sigue abierta la ventana de start-local.bat?';
    const detail = (err.error && (err.error.detail || err.error.message)) as string | undefined;
    if (detail) return detail;
    return `Error ${err.status}`;
  }
  return 'Ocurrió un error inesperado.';
}
