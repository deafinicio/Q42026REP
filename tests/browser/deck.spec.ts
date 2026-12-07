import {test,expect} from '@playwright/test';
test('cover, clicker, contents and boundaries',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('./');
 await expect(page.getByRole('heading',{level:1})).toContainText('Хроніка');
 await page.getByRole('button',{name:'Розпочати перегляд'}).click();
 await expect(page).toHaveURL(/#september$/);await page.keyboard.press('PageDown');
 await expect(page.getByRole('heading',{level:1})).toHaveText('Жовтень.');
 await page.keyboard.press('End');await expect(page.getByRole('button',{name:'Наступний розділ'})).toBeDisabled();
 await page.getByRole('button',{name:'Зміст',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:/Динаміка/}).click();
 await page.getByRole('combobox').selectOption('communities');await expect(page.getByText(/повторюватися/)).toBeVisible();
 await page.setViewportSize({width:390,height:844});await page.keyboard.press('Home');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
test('local values survive reload',async({page})=>{
 await page.goto('./');await page.getByRole('button',{name:'Налаштування показу'}).click();await page.getByRole('button',{name:'Редагувати звіт'}).click();
 await page.getByRole('spinbutton',{name:'Сесії',exact:true}).fill('0');await page.getByLabel('Ключові події').fill('Перевірка редактора');
 await page.getByRole('button',{name:'Зберегти чернетку'}).click();await expect(page.getByRole('dialog')).toHaveCount(0);
 await page.goto('./#september');await page.reload();await expect(page.getByText('Перевірка редактора')).toBeVisible();await expect(page.locator('.metrics b').first()).toHaveText('0');
});
test('offline without graphics acceleration',async({page,context})=>{
 await page.addInitScript(()=>{HTMLCanvasElement.prototype.getContext=(()=>null) as typeof HTMLCanvasElement.prototype.getContext});
 await page.goto('./');await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();await context.setOffline(true);await page.reload();
 await page.getByRole('button',{name:'Розпочати перегляд'}).click();await expect(page.getByRole('heading',{level:1})).toHaveText('Вересень.');await expect(page.locator('.poster')).toBeVisible();
});
