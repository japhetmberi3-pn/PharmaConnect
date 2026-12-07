import { api } from "@/lib/api";

/*
 * Ouvre le reçu PDF (mPDF, généré par le backend) dans un nouvel onglet,
 * comme les impressions d'Eduverse : le lecteur PDF du navigateur permet
 * ensuite d'imprimer ou de télécharger.
 * Un onglet ne peut pas envoyer le jeton : on demande d'abord un lien signé (5 min).
 */
export async function openReceipt(orderId: number | string, download = false): Promise<void> {
  // Onglet ouvert tout de suite (dans le clic) pour ne pas être bloqué comme pop-up.
  const tab = download ? null : window.open("", "_blank");
  if (tab) {
    tab.document.title = "Reçu PDF…";
    tab.document.body.innerHTML =
      '<p style="font-family:system-ui,sans-serif;color:#556;padding:40px;text-align:center">Génération du reçu PDF…</p>';
  }

  try {
    const { url } = await api<{ url: string }>(`/orders/${orderId}/receipt-link${download ? "?download=1" : ""}`);
    if (tab) tab.location.href = url;
    else window.location.href = url;
  } catch (e) {
    tab?.close();
    throw e;
  }
}
