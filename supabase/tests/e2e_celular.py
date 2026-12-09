import re
from playwright.sync_api import sync_playwright
B="http://localhost:3123/mcad"; res=[]
with sync_playwright() as p:
    br=p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); pg=br.new_page()
    pg.goto(B+"/entrar"); pg.click("button[value=admin]"); pg.wait_for_url(B+"/painel")
    pg.goto(B+"/painel/configuracoes"); res.append(("secao config", pg.locator("text=Confirmação do celular (WhatsApp ou SMS)").count()>0)); print(res[-1], flush=True)
    pg.select_option("select[name=canal]","sms"); pg.wait_for_timeout(300)
    res.append(("mobizon default", pg.locator("select[name=provedor]").input_value()=="sms_mobizon")); print(res[-1], flush=True)
    pg.fill("input[name=token]","abc"); pg.locator("form:has(select[name=canal]) button.btn-primario").click()
    pg.wait_for_timeout(1500); res.append(("salvou sms", pg.locator("text=Ativo por SMS").count()>0)); print(res[-1], flush=True)
    pg.fill("input[name=para]","11912345678"); pg.click("text=Enviar teste >> nth=-1"); pg.wait_for_timeout(1500)
    res.append(("teste demo", pg.locator("text=código de teste 123456").count()>0)); print(res[-1], flush=True)
    pg.context.clear_cookies()
    pg.goto(B+"/portal/entrar"); pg.locator("button:has-text('João')").click(); pg.wait_for_url(B+"/portal")
    if pg.locator("text=Li e concordo").count(): pg.click("text=Li e concordo"); pg.wait_for_timeout(1000)
    pg.goto(B+"/portal"); res.append(("banner", pg.locator("text=Confirme seu celular").count()>0)); print(res[-1], flush=True)
    pg.goto(B+"/portal/celular"); pg.click("text=Receber código por SMS"); pg.wait_for_timeout(1500)
    txt=pg.locator("body").inner_text(); m=re.search(r"código (\d{6})", txt); res.append(("codigo enviado", bool(m))); print(res[-1], flush=True)
    pg.fill("input[name=codigo]","000000"); pg.click("button:has-text('Confirmar')"); pg.wait_for_timeout(1200); res.append(("errado", pg.locator("text=Código incorreto").count()>0)); print(res[-1], flush=True)
    pg.fill("input[name=codigo]", m.group(1) if m else "x"); pg.click("button:has-text('Confirmar')"); pg.wait_for_timeout(1500); res.append(("confirmado", pg.locator("text=Celular confirmado").count()>0)); print(res[-1], flush=True)
    pg.goto(B+"/portal"); res.append(("sem banner", pg.locator("text=Confirme seu celular").count()==0)); print(res[-1], flush=True)
    pg.screenshot(path="/tmp/cel.png")
    br.close()

