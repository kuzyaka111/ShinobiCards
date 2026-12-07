import { Link } from 'react-router-dom';
import { EmptyState } from '@/shared/ui/EmptyState/EmptyState';
import { Button } from '@/shared/ui/Button/Button';

export function NotFoundPage() {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
      <EmptyState
        title="Страница не найдена"
        description="Возможно, ссылка устарела или в адресе ошибка."
        action={
          <Link to="/chronicles">
            <Button variant="primary">На главную</Button>
          </Link>
        }
      />
    </div>
  );
}
