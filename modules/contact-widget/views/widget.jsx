// Contact — reference/spec/02-design-system.md node map row 9, §Components
// `form-field` and `media-contact`, reference/spec/04-frontend.md §Section
// layouts (Contact) and reference/spec/03-backend.md §6 (`contact-widget`).
//
// The form is the contact service's own markup (reference/spec/03-backend.md
// §7): without JavaScript it posts form-encoded and the service redirects to
// `/?sent=1#contact` or `/?error=1#contact`; with JavaScript
// `modules/asset/ui/src/js/contact-form.js` sends JSON and writes the field
// errors and the status into this markup. The labels are real `<label>`s
// styled as the Figma placeholders, so they stay visible after typing
// (reference/spec/04-frontend.md §Accessibility).
import {
  Icon, SectionHeading
} from '../../../views/components/ui.jsx';

const ACTION = '/api/v1/contact-form/submit';

// One field: the bordered box (the shared `form-field` component) plus the
// error line the enhanced form fills in. `errorId` is the `aria-describedby`
// target (reference/spec/04-frontend.md §JavaScript).
function Field({
  id, name, label, errorId, children
}) {
  return (
    <div className='s-contact__field'>
      <div className='c-form-field'>
        <label className='c-form-field__label' htmlFor={id}>
          {label}
          {/* Required marked with `*`; screen readers get `aria-required`. */}
          <span aria-hidden='true'>*</span>
        </label>
        {children}
      </div>
      <p
        className='c-form-field-error'
        id={errorId}
        data-contact-error={name}
        hidden
      />
    </div>
  );
}

export default function ({ widget, global }, { apos, __t }) {
  const areas = widget.contactAreas || global?.areasOfInterest || [];
  const successMessage = widget.contactSuccessMessage ||
    global?.successMessage ||
    '';
  const media = widget.mediaContact || {};
  const title = widget.title?.trim();
  const headingId = `s-contact-heading-${widget._id || 'default'}`;
  const idPrefix = `s-contact-${widget._id || 'default'}`;
  const ids = {
    area: `${idPrefix}-area`,
    name: `${idPrefix}-name`,
    email: `${idPrefix}-email`,
    website: `${idPrefix}-website`
  };
  const hasMedia = Boolean(widget.mediaHeading?.trim() ||
    media.name ||
    media.role ||
    media.email);
  const hasContact = Boolean(media.name || media.role || media.email);
  // The no-JavaScript redirect (`?sent=1` / `?error=1`) is turned into the
  // message the live region already shows (reference/spec/03-backend.md §7).
  const statusMessage = widget.contactStatus === 'sent'
    ? successMessage
    : (widget.contactStatus === 'error' ? __t('project:contactError') : '');

  return (
    <section
      className='s-contact section'
      id={widget.anchor || undefined}
      data-contact=''
      aria-labelledby={title ? headingId : undefined}
    >
      <div className='container s-contact__inner'>
        <div className='s-contact__main'>
          <SectionHeading
            id={headingId}
            title={widget.title}
            align='center'
            size='l-wide'
          />
          <form
            className='s-contact__form'
            action={ACTION}
            method='post'
            novalidate
            data-contact-form
            data-message-invalid={__t('project:contactInvalid')}
            data-message-error={__t('project:contactError')}
          >
            <div className='s-contact__fields'>
              <Field
                id={ids.area}
                name='areaOfInterest'
                label={__t('project:contactAreaOfInterest')}
                errorId={`${ids.area}-error`}
              >
                <select
                  className='c-form-field__control t-body'
                  id={ids.area}
                  name='areaOfInterest'
                  required
                  aria-required='true'
                  data-contact-control
                >
                  {/* The label stands in for the empty option. */}
                  <option value='' selected />
                  {areas.map((area) => (
                    <option value={area.value}>{area.label}</option>
                  ))}
                </select>
                <span className='c-form-field__chevron' aria-hidden='true'>
                  <Icon apos={apos} name='chevron-down' />
                </span>
              </Field>
              <Field
                id={ids.name}
                name='fullName'
                label={__t('project:contactFullName')}
                errorId={`${ids.name}-error`}
              >
                <input
                  className='c-form-field__control t-body'
                  id={ids.name}
                  name='fullName'
                  type='text'
                  placeholder=' '
                  autocomplete='name'
                  maxlength='120'
                  required
                  aria-required='true'
                  data-contact-control
                />
              </Field>
              <Field
                id={ids.email}
                name='email'
                label={__t('project:contactEmail')}
                errorId={`${ids.email}-error`}
              >
                <input
                  className='c-form-field__control t-body'
                  id={ids.email}
                  name='email'
                  type='email'
                  placeholder=' '
                  autocomplete='email'
                  required
                  aria-required='true'
                  data-contact-control
                />
              </Field>
              {/* Honeypot and render time: a bot fills `website` or submits
                  within three seconds, and the service drops it silently
                  (reference/spec/03-backend.md §7 step 1). */}
              <div className='u-visually-hidden'>
                <label htmlFor={ids.website}>{__t('project:contactHoneypot')}</label>
                <input
                  id={ids.website}
                  name='website'
                  type='text'
                  tabindex='-1'
                  autocomplete='off'
                />
              </div>
              <input type='hidden' name='ts' value={String(Date.now())} />
            </div>
            <div className='s-contact__actions'>
              <button
                className='c-btn'
                type='submit'
                data-contact-submit
              >
                <span className='c-btn__label'>{widget.submitLabel}</span>
              </button>
            </div>
            <p
              className='s-contact__status t-body'
              role='status'
              data-contact-status
            >
              {statusMessage}
            </p>
          </form>
        </div>
        {hasMedia
          ? <span className='s-contact__divider' aria-hidden='true' />
          : null}
        {hasMedia
          ? (
            <div className='s-contact__media'>
              {widget.mediaHeading?.trim()
                ? (
                  <h3 className='s-contact__media-heading t-subhead'>
                    {widget.mediaHeading}
                  </h3>
                )
                : null}
              {hasContact
                ? (
                  <div className='s-contact__contact'>
                    {media.name
                      ? <p className='s-contact__name t-contact-name'>{media.name}</p>
                      : null}
                    {media.role
                      ? <p className='s-contact__role t-contact-role'>{media.role}</p>
                      : null}
                    {media.email
                      ? (
                        <a
                          className='s-contact__email t-contact-email'
                          href={`mailto:${media.email}`}
                        >
                          {media.email}
                        </a>
                      )
                      : null}
                  </div>
                )
                : null}
            </div>
          )
          : null}
      </div>
    </section>
  );
}
