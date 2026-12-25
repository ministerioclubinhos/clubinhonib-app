import { expect, test } from '@playwright/test';

import { ApiClient } from '../support/api';
import {
  COORDINATOR_EMAIL,
  COORDINATOR_PASSWORD,
  TEACHER_EMAIL,
  TEACHER_PASSWORD,
} from '../support/env';
import {
  launchWindow,
  pagelasOf,
  removeChild,
  seedChild,
  type SeededChild,
} from '../support/children';
import { openCreateForm, saveButton } from '../support/pagela-ui';
import { loginAs } from '../support/session';

/**
 * Efeito entre superfícies: a pagela lançada **pela tela** por professor ou
 * coordenador (contexto próprio) aparece, para o administrador (contexto do
 * projeto), com a autoria certa e a semana certa — inclusive após recarregar.
 */
test.describe.configure({ mode: 'serial' });

const ROLES = [
  { label: 'professor', email: TEACHER_EMAIL, password: TEACHER_PASSWORD },
  { label: 'coordenador', email: COORDINATOR_EMAIL, password: COORDINATOR_PASSWORD },
] as const;

for (const role of ROLES) {
  test(`pagela lançada pelo ${role.label} aparece para o administrador`, async ({
    browser,
    page: adminPage,
  }) => {
    const admin = await ApiClient.login();
    const scoped = await ApiClient.login(role.email, role.password).catch(() => null);
    test.skip(!scoped, `usuário de automação (${role.label}) não existe neste banco`);
    let child: SeededChild | undefined;
    try {
      const me = await scoped!.get<{
        name: string;
        teacherProfile: { club: { id: string } | null } | null;
        coordinatorProfile: { clubs: { id: string }[] } | null;
      }>('/auth/me');
      const clubId = me.teacherProfile?.club?.id ?? me.coordinatorProfile?.clubs[0]?.id;
      test.skip(!clubId, `o ${role.label} de automação não tem clubinho neste banco`);
      const window = await launchWindow(admin);
      test.skip(!window.open, `período letivo fechado hoje (${window.reason})`);

      child = await seedChild(scoped!, { clubId });

      const actor = await loginAs(browser, role.email, role.password);
      try {
        await actor.goto(`/area-das-criancas/${child.id}`);
        const form = await openCreateForm(actor);
        await form.getByLabel('Observações').fill(`cruzado-${role.label}`);
        await saveButton(actor).click();
        await expect(actor.getByText('Pagela salva!')).toBeVisible();
      } finally {
        await actor.context().close();
      }

      const [saved] = await pagelasOf(admin, child.id);
      expect(saved.notes).toBe(`cruzado-${role.label}`);

      for (const reload of [false, true]) {
        if (!reload) await adminPage.goto(`/area-das-criancas/${child.id}`);
        else await adminPage.reload();
        await expect(adminPage.getByTestId('pagela-teacher-pagela-card')).toHaveCount(1);
        await expect(adminPage.getByTestId('pagela-authorship')).toContainText(
          `Lançada por ${me.name}`
        );
        await expect(adminPage.getByTestId('pagela-teacher-pagela-card')).toContainText(
          `cruzado-${role.label}`
        );
      }
    } finally {
      await removeChild(admin, child);
      await scoped?.dispose();
      await admin.dispose();
    }
  });
}
