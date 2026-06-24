# Birddogs UPC Labels

Warehouse label station for printing 1.75″ × 1.5″ UPC labels on the Rollo thermal printer.

## What's in the database

5,671 verified products across 25 product types. Every UPC has been cross-checked against the Master SKU Sheet:
- All UPCs are exactly 12 digits, numbers only
- All pass UPC-A checksum validation
- Zero duplicate UPCs or SKUs
- Every barcode matches its correct product

## Setup

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deploy to Vercel

Push this repo to GitHub, then import it at [vercel.com/new](https://vercel.com/new). It deploys automatically on every push.

## Adding products

Click **+ Add product** on the site. New products save to your browser's local storage and persist across sessions on the same device.

To add products to the permanent database (available on all devices), add entries to `data/products.json` and push to GitHub.

## Printing

- Click **Label** on any row to preview, then **Print label**
- Click **Print shown** to print all currently filtered results
- Labels are sized at exactly 1.75″ × 1.5″ for the Rollo printer
- Set your printer to "Actual Size" (not "Fit to Page")
