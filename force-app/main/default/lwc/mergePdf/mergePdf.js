import { LightningElement, api,wire } from "lwc";
import { NavigationMixin } from 'lightning/navigation';
import pdflib from "@salesforce/resourceUrl/pdfLib";
import { loadScript } from "lightning/platformResourceLoader";
import getData from '@salesforce/apex/MergePdfAttachment.getData';
import getRecordsId from '@salesforce/apex/MergePdfAttachment.getRecordsId';


export default class CreatePDF extends NavigationMixin(LightningElement) {

    @api recordId
    MergePdfAttachment = []
    error
    ids ='' 

    @wire(getRecordsId, {
        accId: '$recordId'
    }) wiredContacts({ error, data }) {
        if (data) {
         this.ids = data
         console.log('data Id '+this.ids)
         this.navigateToFiles()
        }
    } 

    renderedCallback() {
        loadScript(this, pdflib).then(() => {
        });

        console.log('recode ud  ' + this.recordId)
        if (this.recordId) {
            getData({ accountId: this.recordId })
                .then((result) => {
                    this.MergePdfAttachment = JSON.parse(JSON.stringify(result));
                    console.log('Size of File are ' + this.MergePdfAttachment.length)
                    this.error = undefined;
//                   this.createPdf()
                })
                .catch((error) => {
                    console.log('error while calling ' + error)
                }
                )
        }
    }

    async createPdf() {
        const pdfDoc = await PDFLib.PDFDocument.create();
        console.log('pdfDoc is ', pdfDoc)
        if (this.MergePdfAttachment.length < 1)
            return


        var tempBytes = Uint8Array.from(atob(this.MergePdfAttachment[0]), (c) => c.charCodeAt(0));
        console.log('tempBytes', tempBytes)
        const [firstPage] = await pdfDoc.embedPdf(tempBytes);
        const americanFlagDims = firstPage.scale(0.99);
        var page = pdfDoc.addPage();
        console.log('page is ', page)

        page.drawPage(firstPage, {
            ...americanFlagDims,
            x: page.getWidth() - americanFlagDims.width,
            y: page.getHeight() - americanFlagDims.height - 10,
        });


        if (this.MergePdfAttachment.length > 1) {
            for (let i = 1; i < this.MergePdfAttachment.length; i++) {
                tempBytes = Uint8Array.from(atob(this.MergePdfAttachment[i]), (c) => c.charCodeAt(0));
                console.log('tempBtes>> ', tempBytes)
                page = pdfDoc.addPage();
                const usConstitutionPdf = await PDFLib.PDFDocument.load(tempBytes);
                console.log('After ', usConstitutionPdf, usConstitutionPdf.getPages())
                const preamble = await pdfDoc.embedPage(usConstitutionPdf.getPages()[0]);
                console.log(' Inside page is ', page)

                const preambleDims = preamble.scale(0.95);

               /* page.drawPage(preamble, {
                    ...preambleDims,
                    x: page.getWidth() - americanFlagDims.width,
                    y: page.getHeight() - americanFlagDims.height - 10,
                });
                const {width, height } = page.getSize();
                page.drawText('TFG Investment Group',{
                    x: 5,
                    y: height / 2 + 300,
                    size: 50,
                    color: PDFLib.rgb(0.9, 0.2, 0.1),
                    rotate: PDFLib.degrees(-45),
            }); */

            const canvas = document.createElement('canvas');
            document.body.appendChild(canvas);
    
            const ctx = canvas.getContext('2d');
            // Set canvas dimensions to fill the screen
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
    
            // Calculate the square box size and position
            const boxSize = 200; // Size of the square box
            const xPos = canvas.width - boxSize - 20; // 20px margin from the right
            const yPos = 20; // 20px margin from the top
    
            // Draw the square box
            ctx.strokeStyle = 'rgba(180, 204, 152)'; // Light gray border
            ctx.lineWidth = 2;
            ctx.strokeRect(xPos, yPos, boxSize, boxSize);
    
            // Set text properties
            ctx.font = '16px Arial';
            ctx.fillStyle = 'rgb(144, 192, 144)'; // Light gray text
            ctx.textAlign = 'center';
    
            // Content inside the box
            const content = [
                "TFG Investment Group",
                "",
                new Date().toLocaleDateString(), // Today's date
                "",
                "Trust For Growth",
                "Building future together"
            ];
    
            // Draw each line of text
            content.forEach((line, index) => {
                ctx.fillText(line, xPos + boxSize / 2, yPos + 40 + (index * 30));
            });
    
            // Ensure the canvas and watermark stay in the correct position when the window is resized
            window.addEventListener('resize', () => {
                canvas.width = window.innerWidth;
                canvas.height = window.innerHeight;
                ctx.clearRect(0, 0, canvas.width, canvas.height);
    
                // Recalculate position and redraw the box and text
                const xPos = canvas.width - boxSize - 20;
                const yPos = 20;
                ctx.strokeRect(xPos, yPos, boxSize, boxSize);
                content.forEach((line, index) => {
                    ctx.fillText(line, xPos + boxSize / 2, yPos + 40 + (index * 30));
                });
            });

            }

        }
        const pdfBytes = await pdfDoc.save();
        let todayDate = new Date().toLocaleDateString()
        this.saveByteArray("combined1 Watermarked Pdf"+todayDate, pdfBytes);
    }
    saveByteArray(pdfName, byte) {
        var blob = new Blob([byte], { type: "application/pdf" });
        var link = document.createElement("a");
        link.href = window.URL.createObjectURL(blob);
        var fileName = pdfName;
        link.download = fileName;
        link.click();
    }

    navigateToFiles() {
        this[NavigationMixin.Navigate]({
          type: 'standard__namedPage',
          attributes: {
              pageName: 'filePreview'
          },
          state : {
              recordIds: this.ids,
              
          }
        })
      }
}