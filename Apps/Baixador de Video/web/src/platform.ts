export const PLAT_NAME: Record<string, string> = {
  youtube: "YouTube", instagram: "Instagram", tiktok: "TikTok", pinterest: "Pinterest", twitter: "X", facebook: "Facebook",
  vimeo: "Vimeo", reddit: "Reddit", twitch: "Twitch", kwai: "Kwai",
};

/** Cor de identidade de cada plataforma (anel de progresso, brilho e selo do cartão). */
export const PLAT_COLOR: Record<string, string> = {
  youtube: "#ff4d4d", instagram: "#e1306c", tiktok: "#25d6d0", pinterest: "#e60023", twitter: "#4db3ff", facebook: "#4a8cff",
  vimeo: "#1ab7ea", reddit: "#ff5a1f", twitch: "#a970ff", kwai: "#ff8a00",
};

export const platformColor = (p?: string) => PLAT_COLOR[p ?? ""] ?? "#8b5cf6";
export const platformName = (p?: string) => PLAT_NAME[p ?? ""] ?? (p ? p[0].toUpperCase() + p.slice(1) : "Link");

/** Sigla de 1-2 letras para o selo da plataforma (compacto, sem o nome por extenso). */
const MARKS: Record<string, string> = { youtube: "YT", instagram: "IG", tiktok: "TT", pinterest: "P", twitter: "X", facebook: "f", vimeo: "V", reddit: "R", twitch: "Tw", kwai: "K" };
export const platformMark = (p?: string) => MARKS[p ?? ""] ?? "↗";
