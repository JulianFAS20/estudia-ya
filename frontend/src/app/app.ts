import { Component, inject, signal } from '@angular/core';
import { NavigationError, NavigationStart, Router, RouterLink, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  template: `
    <header class="topbar">
      <div class="container bar">
        <a routerLink="/" class="brand">
          <span class="logo" aria-hidden="true">E</span>
          Estudia Ya
        </a>
      </div>
    </header>
    <main>
      @if (navError(); as failedUrl) {
        <div class="container">
          <div class="alert nav-error" role="alert">
            <span>No se pudo abrir la página: no hay conexión con la aplicación. ¿Sigue abierta la ventana de <b>start-local.bat</b>?</span>
            <button class="btn" (click)="retry(failedUrl)">Reintentar</button>
          </div>
        </div>
      }
      <router-outlet />
    </main>
  `,
  styles: `
    .topbar {
      border-bottom: 1px solid var(--border);
      background: var(--surface);
      position: sticky;
      top: 0;
      z-index: 10;
    }
    .bar {
      height: 56px;
      display: flex;
      align-items: center;
    }
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      font-weight: 700;
      color: var(--text);
      font-size: 1.05rem;
    }
    .logo {
      width: 28px;
      height: 28px;
      border-radius: 8px;
      background: var(--accent);
      color: var(--accent-text);
      display: grid;
      place-items: center;
      font-size: 0.9rem;
    }
    main {
      padding: 28px 0 64px;
    }
    .nav-error {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 20px;
    }
  `,
})
export class App {
  /** URL a la que no se pudo navegar (p. ej. el servidor está apagado y no carga la página). */
  protected readonly navError = signal<string | null>(null);

  constructor() {
    inject(Router).events.subscribe((e) => {
      if (e instanceof NavigationStart) this.navError.set(null);
      if (e instanceof NavigationError) this.navError.set(e.url);
    });
  }

  /** Recarga completa: trae la versión actual de la app si el servidor volvió. */
  protected retry(url: string) {
    window.location.assign(url);
  }
}
