import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Canastra da Família Silveira",
    short_name: "Canastra Silveira",
    description:
      "Placar ao vivo, ranking da edição e Hall da Fama histórico (2005–Atual)",
    start_url: "/",
    display: "standalone",
    background_color: "#014A24",
    theme_color: "#014A24",
    lang: "pt-BR",
  };
}

