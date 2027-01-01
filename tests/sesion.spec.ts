import { test, expect, type Page } from '@playwright/test';

// Supabase simulado: no se toca la base real. Necesita NEXT_PUBLIC_SUPABASE_URL vacía o la que sea;
// la clave de localStorage se calcula igual que en lib/sesion.ts.
const ref = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co').hostname.split('.')[0];
const CLAVE = `sb-${ref}-auth-token`;
const USUARIO = { id: '00000000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated', email: 'prueba@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const ahora = () => Math.floor(Date.now() / 1000);
const jwt = (exp: number) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: USUARIO.id, exp })}.firma`;
const sesion = (exp: number) => ({ access_token: jwt(exp), refresh_token: 'r1', token_type: 'bearer', expires_in: 3600, expires_at: exp, user: USUARIO });

type Modo = 'ok' | 'sinRed' | 'rechazada';
async function simular(page: Page, modo: () => Modo) {
  await page.route(`**://${ref}.supabase.co/**`, async r => {
    const u = r.request().url();
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: cors });
    if (u.includes('/auth/v1/')) {
      if (modo() === 'sinRed') return r.abort('internetdisconnected');
      if (modo() === 'rechazada') return r.fulfill({ status: 403, headers: cors, json: { code: 'session_not_found', message: 'Session not found' } });
      if (u.includes('/token')) return r.fulfill({ status: 200, headers: cors, json: sesion(ahora() + 3600) });
      if (u.includes('/user')) return r.fulfill({ status: 200, headers: cors, json: USUARIO });
      return r.fulfill({ status: 204, headers: cors });
    }
    return r.fulfill({ status: 200, headers: cors, json: u.includes('quiniela_jugadores') && r.request().headers().accept?.includes('vnd.pgrst.object') ? { apodo: 'Prueba', nombre: 'Prueba', rol: 'jugador' } : [] });
  });
}
const guardar = (page: Page, exp: number) =>
  page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('x')) { localStorage.setItem(k, v); sessionStorage.setItem('x', '1'); } }, [CLAVE, JSON.stringify(sesion(exp))] as const);

test('Google regresa al mismo dominio donde se abrió la app', async ({ page, baseURL }) => {
  let regreso = '';
  await simular(page, () => 'ok');
  await page.route('**/auth/v1/authorize**', r => {
    regreso = new URL(r.request().url()).searchParams.get('redirect_to') ?? '';
    return r.fulfill({ status: 200, contentType: 'text/html', body: 'google' });
  });
  await page.goto('/login');
  await page.getByRole('button', { name: 'Continuar con Google' }).click();
  await expect.poll(() => regreso).toBe(`${baseURL}/auth/callback`);
});

test('al volver de Google la sesión queda guardada y sobrevive a cerrar y abrir', async ({ page, context }) => {
  await simular(page, () => 'ok');
  const s = sesion(ahora() + 3600);
  await page.goto(`/auth/callback#access_token=${s.access_token}&refresh_token=r1&expires_in=3600&expires_at=${s.expires_at}&token_type=bearer`);
  await expect(page.getByRole('link', { name: 'Ir a mi quiniela' })).toBeVisible();
  await page.close();
  const otra = await context.newPage();
  await simular(otra, () => 'ok');
  await otra.goto('/perfil');
  await expect(otra.getByRole('button', { name: 'Cambiar de cuenta' })).toBeVisible();
  await expect(otra).toHaveURL(/\/perfil/);
});

test('token vencido: se renueva solo al abrir', async ({ page }) => {
  await guardar(page, ahora() - 86400);
  await simular(page, () => 'ok');
  await page.goto('/login');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('link', { name: 'Ir a mi quiniela' })).toBeVisible();
});

test('sin red al abrir no manda a /login ni borra la sesión', async ({ page }) => {
  await guardar(page, ahora() + 3600);
  await simular(page, () => 'sinRed');
  await page.goto('/predicciones');
  await page.waitForTimeout(3000);
  await expect(page).toHaveURL(/\/predicciones/);
  expect(await page.evaluate(k => localStorage.getItem(k), CLAVE)).toBeTruthy();
});

test('sesión rechazada por el servidor sí pide entrar', async ({ page }) => {
  await guardar(page, ahora() + 3600);
  await simular(page, () => 'rechazada');
  await page.goto('/predicciones');
  await expect(page).toHaveURL(/\/login/);
});

test('cambiar de cuenta cierra solo este aparato', async ({ page }) => {
  await guardar(page, ahora() + 3600);
  await simular(page, () => 'ok');
  let alcance = '';
  page.on('request', r => { if (r.url().includes('/logout')) alcance = new URL(r.url()).searchParams.get('scope') ?? ''; });
  page.on('dialog', d => d.accept());
  await page.goto('/perfil');
  await page.getByRole('button', { name: 'Cambiar de cuenta' }).click();
  await expect.poll(() => alcance).toBe('local');
});
