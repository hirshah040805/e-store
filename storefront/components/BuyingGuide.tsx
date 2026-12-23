"use client"

import { useState } from "react"
import Link from "next/link"
import Image from "next/image"

const GUIDES = {
  cleaning: {
    tip: "Choose Coral Fleece for a larger, thicker cloth. The Smart Clean set gives you four smaller towels to keep separate for different jobs.",
    cards: [
      {
        title: "Coral Fleece Cloths",
        points: [
          "Dusting dashboards and wiping larger surfaces",
          "Two 40 × 60 cm cloths in blue and lilac",
          "600 GSM velvet microfiber",
        ],
        href: "/products/coral-fleece",
        img: "https://res.cloudinary.com/kqy4zinu/image/upload/v1797846995/claspo/ref_migrated/0.webp",
      },
      {
        title: "Smart Clean Towels",
        points: [
          "Keeping a cloth in several rooms",
          "Four charcoal 40 × 40 cm towels",
          "360 GSM microfiber",
        ],
        href: "/products/smart-clean-towels",
        img: "https://res.cloudinary.com/kqy4zinu/image/upload/v1797847030/claspo/ref_migrated/1.webp",
      },
    ],
  },
  storage: {
    tip: "Pick Vacuum Storage Bags for home bedding and seasonal closets, or Travel Edition with luggage tags for suitcase packing.",
    cards: [
      {
        title: "Vacuum Storage Bags",
        points: [
          "Putting away bedding and seasonal clothes",
          "2 jumbo, 2 medium and 1 small bag",
          "Hand pump included",
        ],
        href: "/products/vacuum-storage-bags",
        img: "https://res.cloudinary.com/kqy4zinu/image/upload/v1797847161/claspo/ref_migrated/2.webp",
      },
      {
        title: "Travel Edition Vacuum Bags",
        points: [
          "Packing bulky clothes for trips",
          "2 jumbo, 2 medium and 1 small bag",
          "Hand pump and luggage tags included",
        ],
        href: "/products/travel-edition",
        img: "https://res.cloudinary.com/kqy4zinu/image/upload/v1797847817/claspo/ref_migrated/5.webp",
      },
    ],
  },
}

export default function BuyingGuide() {
  const [tab, setTab] = useState<"cleaning" | "storage">("cleaning")
  const active = GUIDES[tab]

  return (
    <section id="guide" className="ref-guide-section">
      <div className="ref-guide-header">
        <h2 className="ref-guide-title">Buying Guide</h2>

        <div className="ref-guide-tabs">
          <button
            type="button"
            onClick={() => setTab("cleaning")}
            className={`ref-guide-tab${tab === "cleaning" ? " active" : ""}`}
          >
            Cleaning cloths
          </button>
          <button
            type="button"
            onClick={() => setTab("storage")}
            className={`ref-guide-tab${tab === "storage" ? " active" : ""}`}
          >
            Vacuum bags
          </button>
        </div>
      </div>

      <p className="ref-guide-tip">{active.tip}</p>

      <div className="ref-guide-pair">
        {active.cards.map((card) => (
          <div key={card.title} className="ref-guide-option">
            <div className="ref-guide-shot">
              <img src={card.img} alt={card.title} className="ref-guide-img" />
            </div>
            <div className="ref-guide-content">
              <h3 className="ref-guide-card-title">{card.title}</h3>
              <div className="ref-guide-lines">
                {card.points.map((pt) => (
                  <p key={pt} className="ref-guide-line">
                    {pt}
                  </p>
                ))}
              </div>
              <Link href={card.href} className="ref-guide-link">
                <span>View product</span>
                <span aria-hidden="true">&rarr;</span>
              </Link>
            </div>
          </div>
        ))}
      </div>

      <style jsx>{`
        .ref-guide-section {
          background: #ffffff;
          padding: clamp(36px, 5vw, 72px) max(4.8%, calc((100vw - 1550px) / 2));
          border-top: 1px solid #eadfe0;
        }
        .ref-guide-header {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          margin-bottom: 12px;
        }
        .ref-guide-title {
          font-size: clamp(26px, 2.3vw, 40px);
          font-weight: 700;
          letter-spacing: -0.035em;
          color: #211c1d;
          margin: 0;
        }
        .ref-guide-tabs {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
        }
        .ref-guide-tab {
          padding: 9px 18px;
          border-radius: 6px;
          font-size: 13.5px;
          font-weight: 700;
          border: 1px solid #eadfe0;
          background: #ffffff;
          color: #211c1d;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .ref-guide-tab.active {
          background: #e11024;
          border-color: #e11024;
          color: #ffffff;
        }
        .ref-guide-tip {
          font-size: 15px;
          color: #51463f;
          max-width: 660px;
          line-height: 1.6;
          margin: 0 0 26px;
        }
        .ref-guide-pair {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 20px;
        }
        .ref-guide-option {
          background: #fff4f5;
          padding: 24px;
          border-radius: 18px;
          display: flex;
          align-items: center;
          gap: 22px;
          min-width: 0;
        }
        .ref-guide-shot {
          width: 36%;
          flex-shrink: 0;
          border-radius: 12px;
          aspect-ratio: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
          overflow: hidden;
          background: #ffffff;
        }
        .ref-guide-img {
          width: 100%;
          height: 100%;
          object-fit: contain;
          mix-blend-mode: multiply;
          display: block;
        }
        .ref-guide-content {
          min-width: 0;
          flex: 1;
        }
        .ref-guide-card-title {
          font-size: 22px;
          font-weight: 700;
          letter-spacing: -0.04em;
          color: #211c1d;
          margin: 0 0 8px;
          line-height: 1.2;
        }
        .ref-guide-lines {
          margin-bottom: 14px;
        }
        .ref-guide-line {
          font-size: 14px;
          color: #595959;
          line-height: 1.6;
          margin: 0;
        }
        .ref-guide-link {
          font-size: 14px;
          font-weight: 700;
          color: #211c1d;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          text-decoration: none;
        }
        .ref-guide-link:hover {
          color: #ac081b;
        }
        @media (max-width: 1100px) {
          .ref-guide-option {
            padding: 16px;
            gap: 14px;
          }
          .ref-guide-line {
            font-size: 13.5px;
          }
        }
        @media (max-width: 740px) {
          .ref-guide-pair {
            grid-template-columns: 1fr;
          }
          .ref-guide-shot {
            width: 30%;
          }
          .ref-guide-card-title {
            font-size: 19px;
          }
          .ref-guide-line {
            font-size: 13px;
          }
        }
      `}</style>
    </section>
  )
}
