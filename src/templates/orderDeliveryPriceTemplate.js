const formatAmount = (amount) =>
  Number(amount).toLocaleString("fr-FR") + " XOF";

module.exports = ({ user, order, answerUrl }) => `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#333;">
      <h2 style="color:#1a1a1a;">Bonjour ${user.firstName},</h2>
      <p>Voici le prix de livraison proposé pour votre commande <strong>${order.orderNumber}</strong> :</p>

      <table style="width:100%;margin-top:16px;">
        <tr><td>Sous-total</td><td style="text-align:right;">${formatAmount(order.subtotal)}</td></tr>
        <tr><td>Livraison</td><td style="text-align:right;">${formatAmount(order.shippingCost)}</td></tr>
        <tr style="font-weight:bold;font-size:16px;"><td>Total</td><td style="text-align:right;">${formatAmount(order.totalAmount)}</td></tr>
      </table>

      <p style="margin-top:24px;">Votre commande sera validée une fois votre accord obtenu.</p>
      <p style="margin:24px 0;text-align:center;">
        <a href="${answerUrl}" style="background:#0f66dd;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;">Accepter ou refuser ce prix</a>
      </p>
      <p>Si vous refusez, nous pourrons vous proposer un autre prix.</p>
      <p>Cordialement,<br/>L'équipe BuurElec</p>
    </div>
  `;
