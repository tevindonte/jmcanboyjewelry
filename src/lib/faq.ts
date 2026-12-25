import { siteConfig } from '@/lib/site.config';
import { isFoundingDiscountActive, pricing } from '@/lib/pricing.config';
import { silverGrillUsd } from '@/lib/pricing';

const sixOnSixPlain = silverGrillUsd(12, 0) ?? 0;
const sixOnSixGrillDeposit = Math.round((sixOnSixPlain * pricing.depositPercent) / 100);
const sixOnSixDue = sixOnSixGrillDeposit + (pricing.kitFee ?? 0);
const sixOnSixBalance = sixOnSixPlain - sixOnSixGrillDeposit;

export function buildFaq(top6Gold10k: number) {
  return [
    {
      q: 'What do you make?',
      a: `Custom removable grillz, made from your mold so they fit your teeth. Sterling silver, gold (10k, 14k, 18k, 22k), or platinum. Priced by how many teeth you pick: top, bottom, or both. Common sets: top 6, top 8, 6 on 6, 8 on 8. Hand-finished and polished. Not dental work, not permanent / fixed grills.`,
    },
    {
      q: 'What styles and silver prices?',
      a: `Silver is priced by the number of teeth, from $${pricing.minimumOrder} for 1 or 2 teeth up to $${silverGrillUsd(16, 0)} for 8 on 8. Plain is a full cap. Window (open face with a rim) is the same price as plain. Deep cut (horizontal grooves) adds $${pricing.deepCutPerToothUsd} a tooth, up to $${pricing.deepCutCapUsd}. Cuts and textures (diamond cut, trillion, starburst, star dust) add the same $${pricing.deepCutPerToothUsd} a tooth, up to $${pricing.deepCutCapUsd}. A top 6 plain set is $${silverGrillUsd(6, 0)}. A 6 on 6 plain set is $${sixOnSixPlain}. Minimum order $${pricing.minimumOrder}. Black finish adds $${pricing.finishAddOnUsd.black}. Gold plating on silver adds $${pricing.finishAddOnUsd.gold_plated} and a few days. Touch-ups later are about $20.`,
    },
    {
      q: 'What about gold, platinum, plating, or stones?',
      a: `Plain gold and platinum are priced online. White, yellow, and rose gold are the same price. A top 6 plain 10k set is $${top6Gold10k}. Window, deep cut, and cuts or textures on gold or platinum are a quote: you see a ballpark, then save and request a quote. The price is for average-size teeth. If your scan is much heavier, we tell you before we cast. Not dental gold, not permanent. Stones (diamond, CZ, moissanite, etc.) are upon request.`,
    },
    {
      q: 'Do you do diamond cuts, trillion cuts, starburst, or star dust?',
      a: `On silver, they add $${pricing.deepCutPerToothUsd} a tooth, up to $${pricing.deepCutCapUsd}, and that price checks out. On gold or platinum they are a quote, and you see a ballpark first. Fine detail can soften a little when a piece is cast and polished.`,
    },
    {
      q: 'How does ordering work?',
      a: `Build your set online, pay the silver deposit at checkout, then send your mold. Every customer takes their own impression, including customers who meet us in person in ${siteConfig.location}. We provide the materials, written instructions, a how-to video, and voice guidance. We do not place, hold, or position the tray in your mouth. You may also send a dentist scan (STL, OBJ, or PLY) instead. We cast and finish from that mold. The remaining grill balance is due before your piece ships.`,
    },
    {
      q: 'How does the deposit and kit fee work?',
      a: `${pricing.depositPercent}% of the grill, plus $${pricing.kitFee} in that deposit when we provide kit materials (mailed or in person). The kit is charged on top of the grill, not credited. The same rule is used for silver, gold, and platinum. Example: 6 on 6 plain silver ($${sixOnSixPlain}) with a kit: deposit $${sixOnSixDue} ($${sixOnSixGrillDeposit} + $${pricing.kitFee}), balance $${sixOnSixBalance}. A dentist scan has no kit fee, unless we provide kit materials. See Terms for when the deposit / kit fee become non-refundable.`,
    },
    {
      q: 'How does the mail kit and return label work?',
      a: `The kit is $${pricing.kitFee}, charged on top of the grill (not credited). The same fee applies when we provide kit materials in person. The kit and the prepaid return label can arrive separately: the label is emailed as a PDF, or as a QR code the Post Office can print if you have no printer. Put the impression in the kit's box or a padded envelope, stick on the label, drop it off at USPS. You don't pay to ship it back. Mail it back within a day or two of taking the impression. A dentist scan has no kit fee, unless we provide kit materials.`,
    },
    {
      q: 'Do I need a dentist?',
      a: 'No. You take your own impression with our kit and instructions, or send a dentist scan (STL, OBJ, or PLY). If we meet in person, we can coach you by voice, but you place the tray yourself. Fit comes from the mold or scan, not the 3D preview on the site.',
    },
    {
      q: 'Do you take my impression?',
      a: 'No. You take it yourself with our kit and instructions, or send a dentist scan. If we meet in person, we can coach you by voice, but you place the tray yourself.',
    },
    {
      q: 'Is shipping free?',
      a: 'Finished grills ship free. Gold and platinum orders ship insured with signature. Shipping is included in the price.',
    },
    {
      q: 'How long does it take?',
      a: `${siteConfig.turnaround} That is an estimate, not a guarantee. No rush or event-date promises. If you have a date, tell us and we will say honestly whether it is realistic.`,
    },
    {
      q: 'Can I eat or sleep in them?',
      a: 'No. Take them out to eat and sleep. Clean with warm soapy water and a soft toothbrush; shine with a silver polishing cloth. Sterling can tarnish over time. Gold and platinum do not tarnish like sterling. Same gentle cleaning, same out-for-meals-and-sleep rule. More on the care page.',
    },
    {
      q: 'What if the impression or piece has a problem?',
      a: `If your impression is unusable, we'll tell you why and send one replacement kit with no second kit fee (extra replacement kits are $${pricing.kitFee} each). In-person retakes are free. If a finished sterling silver piece doesn't fit because of our work, we'll adjust or remake it once at no charge. If the problem is from an unusable or rushed impression, a remake is quoted separately. Gold and platinum remakes are not free unless your quote says so. Email ${siteConfig.contactEmail} on your order.`,
    },
    ...(isFoundingDiscountActive()
      ? [
          {
            q: 'Is there an early-client discount?',
            a: `Yes. A limited early-client discount (${pricing.founding.discountPercent}% off) while founding slots remain. It requires consent to film and post your impression, fit, and results. Details are on the Terms page and at checkout.`,
          },
        ]
      : []),
  ];
}
