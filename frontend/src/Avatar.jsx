export function Avatar({ person, online, size = '' }) {
  const initials = person.fullName.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('')
  const color = person._id ? parseInt(person._id.slice(-2), 16) % 5 : 0

  return (
    <span className={`avatar avatar-${color} ${size}`} aria-hidden="true">
      {person.profilePic ? <img src={person.profilePic} alt="" /> : initials}
      {online && <span className="avatar-online" />}
    </span>
  )
}
