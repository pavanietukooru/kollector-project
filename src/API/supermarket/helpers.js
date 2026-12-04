export const apiErrorMessage = (error, fallback = "Something went wrong. Please try again.") => {
	const payload = error?.payload || error?.body || error;
	const message = payload?.message || error?.message;
	if (Array.isArray(message)) return message.join(" · ");
	return message || fallback;
};

export const downloadBase64Export = (payload = {}) => {
	let exportData = payload;
	let base64 = "";
	for (let depth = 0; depth < 4 && exportData && typeof exportData === "object"; depth += 1) {
		base64 = exportData.base64 ?? exportData.base64Data ?? exportData.base64File ?? exportData.fileBase64 ?? exportData.fileData ?? "";
		if (base64) break;
		exportData = exportData.data ?? exportData.result ?? exportData.file ?? exportData.export ?? exportData.payload ?? null;
	}
	if (!base64 && typeof exportData === "string") base64 = exportData;
	if (typeof base64 !== "string" || !base64) return false;

	const dataUri = base64.match(/^data:([^;,]+)?;base64,([\s\S]*)$/);
	const encoded = dataUri ? dataUri[2] : base64;
	const binary = atob(encoded);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
	const mimeType = exportData?.mimeType ?? exportData?.contentType ?? payload?.mimeType ?? payload?.contentType ?? dataUri?.[1];
	const filename = exportData?.filename ?? exportData?.fileName ?? payload?.filename ?? payload?.fileName;
	const blob = new Blob([bytes], { type: mimeType || "application/octet-stream" });
	const url = URL.createObjectURL(blob);
	const anchor = document.createElement("a");
	anchor.href = url;
	anchor.download = filename || `export-${Date.now()}`;
	document.body.append(anchor);
	anchor.click();
	anchor.remove();
	URL.revokeObjectURL(url);
	return true;
};
