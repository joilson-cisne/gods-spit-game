import { NAME_MAX } from '../logic/storage';

/**
 * Caixa de texto em HTML por cima do jogo, para digitar o nome do jogador.
 * Usa HTML de propósito: abre o teclado do celular sem truques.
 */
export function askName(title = 'Nome do jogador'): Promise<string | null> {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.style.cssText =
      'position:fixed;inset:0;background:rgba(14,26,61,.6);display:flex;align-items:center;justify-content:center;z-index:10;font-family:system-ui,sans-serif;';
    overlay.innerHTML = `
      <form style="background:#fff;border-radius:20px;padding:22px;width:min(320px,86vw);box-shadow:0 10px 30px rgba(0,0,0,.3)">
        <div style="font-weight:700;font-size:20px;color:#1d3b8f;margin-bottom:12px"></div>
        <input maxlength="${NAME_MAX}" autocomplete="off" autocapitalize="words" enterkeyhint="done"
          style="width:100%;box-sizing:border-box;font-size:20px;padding:10px 12px;border:2px solid #9fc3ea;border-radius:12px;outline:none" />
        <div style="display:flex;gap:10px;margin-top:16px">
          <button type="button" data-cancel style="flex:1;font-size:17px;padding:10px;border:0;border-radius:999px;background:#e6ebf3;color:#33405c">Cancelar</button>
          <button type="submit" style="flex:1;font-size:17px;font-weight:700;padding:10px;border:0;border-radius:999px;background:#ffd23b;color:#3a2a00">Criar</button>
        </div>
      </form>`;
    (overlay.querySelector('form > div') as HTMLDivElement).textContent = title;
    const form = overlay.querySelector('form') as HTMLFormElement;
    const input = overlay.querySelector('input') as HTMLInputElement;
    input.placeholder = 'Seu nome';
    const done = (value: string | null) => {
      overlay.remove();
      resolve(value);
    };
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      done(input.value);
    });
    (overlay.querySelector('[data-cancel]') as HTMLButtonElement).addEventListener('click', () => done(null));
    overlay.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') done(null);
    });
    overlay.addEventListener('pointerdown', (e) => e.stopPropagation());
    document.body.appendChild(overlay);
    setTimeout(() => input.focus(), 50);
  });
}
