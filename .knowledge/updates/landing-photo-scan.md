# Photo scan on the public website

The Features section opens with a photo scan card in English, Sinhala and Tamil. An illustration shows a service invoice being scanned and the same three details (date, mileage, payment) ticked on a phone. It has no words, so all languages share it. `ScanArt.tsx` stacks the layers from `public/img/scan/`, and their positions are in `globals.css`. The layers were rendered from one 1536 by 1024 scene, so replace them together.

The scan runs once when the card scrolls into view, and again when a mouse enters the card. With reduced motion the finished scene is shown.

The copy says the driver reviews and corrects before saving, because faint or unusual documents can leave fields empty, and that photos are read on the device. It does not mention PDFs or insurance, which the scan does not support.

The desktop Features menu lists the six feature cards. The languages item is left out because the header has its own language switcher.

Release the card with or after photo scan itself.
