"use client";

export default function RegistrationViewButton({ company, dialogId }) {
  return (
    <button type="button" aria-label={`View registration for ${company}`} aria-haspopup="dialog"
      aria-controls={dialogId}
      className="cursor-pointer rounded-lg bg-[#084032] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#0a5a47]"
      onClick={() => document.getElementById(dialogId)?.showModal()}>
      View
    </button>
  );
}
