'use client'

export default function RefreshButton() {
  return (
    <button
      onClick={() => window.location.reload()}
      className="mt-4 px-5 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-500 transition"
    >
      Refresh
    </button>
  )
}
