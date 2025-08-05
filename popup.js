document.getElementById("aadhar-image").addEventListener("change", function () {
  const file = this.files[0];
  const status = document.getElementById("status");

  if (!file) {
    status.textContent = "❌ No file selected.";
    return;
  }

  status.textContent = "🔄 Reading image...";

  const reader = new FileReader();
  reader.onload = function () {
    const image = reader.result;
    status.textContent = "🔍 Processing image with OCR...";

    Tesseract.recognize(image, 'eng', {
      logger: m => console.log(m)
    }).then(({ data: { text } }) => {
      console.log("OCR Text:\n", text);

      // Aadhaar
      const aadharMatch = text.match(/\b\d{4}[\s\-]?\d{4}[\s\-]?\d{4}\b/);
      const dobMatch = text.match(/\b\d{2}[\/\-]\d{2}[\/\-]\d{4}\b/);

      let nameMatch = text.match(/(?:Name|Naav|Naam|नाम)[:\s]*([A-Z][a-zA-Z\s]{3,})/i);
      if (!nameMatch) {
        const lines = text.split('\n').map(l => l.trim()).filter(l => l);
        for (const line of lines) {
          if (!/\d/.test(line) && line.length >= 5 && line.length <= 40) {
            nameMatch = [null, line];
            break;
          }
        }
      }

      const name = nameMatch ? nameMatch[1].trim() : "";
      const dob = dobMatch ? dobMatch[0].trim() : "";
      const aadhar = aadharMatch ? aadharMatch[0].replace(/\s+/g, '') : "";

      console.log("Extracted ➤", { name, dob, aadhar });

      // Fill form fields on page via content script
      chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
        chrome.scripting.executeScript({
          target: { tabId: tabs[0].id },
          func: fillForm,
          args: [name, dob, aadhar]
        });
      });

      status.textContent = "✅ Extracted & Sent to Page!";
    }).catch(err => {
      console.error("OCR Failed:", err);
      status.textContent = "❌ Failed to process image.";
    });
  };

  reader.onerror = () => {
    status.textContent = "❌ Couldn't read the file.";
  };

  reader.readAsDataURL(file);
});

function fillForm(name, dob, aadhar) {
  const allInputs = document.querySelectorAll('input');
  allInputs.forEach(input => {
    const field = (input.name + input.id + input.placeholder).toLowerCase();
    if (field.includes("name") || field.includes("naav") || field.includes("naam")) {
      input.value = name;
    } else if (field.includes("dob") || field.includes("birth") || field.includes("taarikh")) {
      input.value = dob;
    } else if (field.includes("aadhaar") || field.includes("aadhar") || field.includes("uid")) {
      input.value = aadhar;
    }
  });
}
