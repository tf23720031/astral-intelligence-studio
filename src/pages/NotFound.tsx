import { Link } from 'react-router-dom'
import { EmptyState } from '../components/ui'

export default function NotFound() {
  return <div className="card card-ornament"><EmptyState title="找不到這個房間" desc="此頁面不存在，或已被移到事務所的其他樓層。" action={<Link to="/" className="btn btn-primary">回到工作室總覽</Link>} /></div>
}
