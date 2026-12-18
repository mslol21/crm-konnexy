export function safePublicLink(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

export function companyResearchLink(name: string, city: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name} ${city}`)}`;
}

export function createKonnexyDraft(name: string, service: string): string {
  return `Olá, equipe da ${name}! Sou o Massami, da Konnexy. Trabalho com ${service.toLocaleLowerCase("pt-BR")} para pequenos negócios. Gostaria de entender como vocês divulgam os serviços e recebem novos contatos hoje. Posso conversar com a pessoa responsável?`;
}
