/** Flash messages after kwento actions (?notice=…). Fixed text only: a crafted link can't show made-up messages. */
export const KWENTO_NOTICES: Record<string, string> = {
	created: "Draft created. You can add photos now.",
	saved: "Changes saved.",
	published: "Published. It's live on the wall now.",
	unpublished: "Back to draft and hidden from the site. Photos are kept.",
	restored: "Restored as a draft. Its photos were deleted when it was withdrawn.",
	withdrawn: "Withdrawn: hidden from the site and its photos deleted. Copies in browsers and the CDN expire within a day.",
	held: "Your changes are saved as a draft, but it wasn't published yet: see the message above.",
	erased:
		"Deleted permanently: the story, its photos, its old links and the title in the activity log. Now delete the consent proof folder in Microsoft 365 and add an erasure note (the entry id below and today's date, no name) to the consent log.",
};

/** ?error=<code> → fixed text. Unknown codes show nothing. Codes come from the save schema's field names. */
export const KWENTO_ERRORS: Record<string, string> = {
	title: "Add a title (up to 200 characters).",
	body: "Add the story (up to 150 words and 1,500 characters). A longer story belongs on the blog.",
	slug: "The URL slug can use letters, numbers and dashes only.",
	language: "Choose a language.",
	translation: "The translation can be up to 600 characters.",
	photos: "One of the photos isn't part of this story, or there are more than 20. Remove it and add it again.",
	alt: "Every photo needs alt text before publishing.",
	story_date: "Check the story date.",
	date_precision: "Check the date precision.",
	credit_name: "The credit can be up to 120 characters.",
	sign_off: "The sign-off can be up to 120 characters.",
	sort_order: "The weight must be a whole number between −1000 and 1000.",
	photo_people: "Choose who is in the photos before publishing.",
	confirm_photos: "New photos were added: confirm again who is in them.",
	story_people: "Choose whether the story shows who it is about before publishing.",
	consent_named: "A name in the credit, sign-off or a photo credit needs their OK. Leave the credit empty for “a suki”, or credit photos to “Merkado PH”.",
	confirm_named: "The name changed: confirm again that they agreed to this version.",
	consent_notes: "Consent notes can be up to 1,000 characters.",
	source_notes: "Source notes can be up to 1,000 characters.",
	"db-consent": "The database refused it: a name or photos need the consent choices first. Check the Consent section.",
	"consent-reset":
		"Saved, but the database reset a consent tick because the name or photos changed. Tick it again (and confirm) if they agreed to this version.",
	gone: "That story no longer exists.",
	save: "Couldn't save. Check the fields and try again.",
	published: "A published story can't be saved with these problems. Fix them, or use Revert to draft first.",
	withdraw: "Couldn't withdraw the story. Try again.",
	"withdraw-r2": "The story is hidden, but its photos couldn't be deleted yet. Press Withdraw again to retry.",
	"withdraw-photos": "The photos were deleted, but the story still lists them. Press Withdraw again to finish.",
	erase: "Couldn't delete the story. Nothing public is left; try again.",
	"erase-hide": "Couldn't hide the story, so it is still live. Nothing was deleted. Try again, or use Revert to draft first.",
	"erase-r2": "The story is hidden, but its photos couldn't be deleted, so the story was kept. Try Delete permanently again.",
	invalid: "Some fields weren't valid. Check them and try again.",
};
