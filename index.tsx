/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { GoogleGenAI, Modality } from "@google/genai";

const fileInput = document.getElementById("file-input") as HTMLInputElement;
const fileLabel = document.getElementById("file-label") as HTMLLabelElement;
const promptInput = document.getElementById("prompt-input") as HTMLInputElement;
const generateButton = document.getElementById("generate-button") as HTMLButtonElement;
const skinnyButton = document.getElementById("skinny-button") as HTMLButtonElement;
const originalImage = document.getElementById("original-image") as HTMLImageElement;
const resultImage = document.getElementById("result-image") as HTMLImageElement;
const loader = document.getElementById("loader") as HTMLDivElement;
const errorMessage = document.getElementById("error-message") as HTMLParagraphElement;

let uploadedImage: {
  mimeType: string;
  data: string;
} | null = null;

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Utility to convert file to base64
const fileToGenerativePart = async (file: File) => {
  const base64EncodedDataPromise = new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve((reader.result as string).split(",")[1]);
    reader.readAsDataURL(file);
  });
  return {
    mimeType: file.type,
    data: await base64EncodedDataPromise,
  };
};

const updateButtonState = () => {
  const imageUploaded = !!uploadedImage;
  generateButton.disabled = !imageUploaded || !promptInput.value.trim();
  skinnyButton.disabled = !imageUploaded;
};

const performGeneration = async (prompt: string) => {
  if (!uploadedImage) return;

  // Disable buttons and show loader
  generateButton.disabled = true;
  skinnyButton.disabled = true;
  loader.classList.remove("hidden");
  resultImage.classList.add("processing");
  errorMessage.classList.add("hidden");

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-image",
      contents: {
        parts: [
          {
            inlineData: uploadedImage,
          },
          {
            text: prompt,
          },
        ],
      },
      config: {
        responseModalities: [Modality.IMAGE, Modality.TEXT],
      },
    });

    // Add robust checks to prevent accessing properties of undefined
    if (
      !response.candidates ||
      response.candidates.length === 0 ||
      !response.candidates[0].content ||
      !response.candidates[0].content.parts
    ) {
      console.error("Invalid response from API:", response);
      errorMessage.textContent =
        "The model did not generate a response. This could be due to the prompt being blocked. Please try a different prompt.";
      errorMessage.classList.remove("hidden");
      return;
    }

    let imageFound = false;
    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        const base64ImageBytes: string = part.inlineData.data;
        resultImage.src = `data:${part.inlineData.mimeType};base64,${base64ImageBytes}`;
        imageFound = true;
        break; // Exit after finding the first image
      }
    }
    
    if (!imageFound) {
      errorMessage.textContent = "The model returned a response, but it did not contain an image. Please adjust your prompt and try again.";
      errorMessage.classList.remove("hidden");
    }

  } catch (error) {
    console.error(error);
    errorMessage.textContent =
      "Failed to generate image. Please try again or adjust your prompt.";
    errorMessage.classList.remove("hidden");
  } finally {
    // Hide loader and re-evaluate button states
    loader.classList.add("hidden");
    resultImage.classList.remove("processing");
    updateButtonState();
  }
};

fileInput.addEventListener("change", async (event) => {
  const files = (event.target as HTMLInputElement).files;
  if (!files || files.length === 0) return;

  const file = files[0];
  try {
    uploadedImage = await fileToGenerativePart(file);
    originalImage.src = URL.createObjectURL(file);
    fileLabel.textContent = file.name;
    errorMessage.classList.add("hidden");
    updateButtonState();
  } catch (e) {
    console.error(e);
    errorMessage.textContent = "Error reading file. Please try another image.";
    errorMessage.classList.remove("hidden");
  }
});

promptInput.addEventListener("input", updateButtonState);

generateButton.addEventListener("click", () => {
  performGeneration(promptInput.value);
});

skinnyButton.addEventListener("click", () => {
  performGeneration(
    "Make the person's face in the photo visibly slimmer. Sharpen the jawline, reduce the fullness of the cheeks, and create a more sculpted, defined facial structure."
  );
});