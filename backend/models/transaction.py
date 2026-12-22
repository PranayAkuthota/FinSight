from sqlalchemy import Boolean, Column, Date, Float, ForeignKey, Integer, String, UniqueConstraint
from database.connection import Base


class Transaction(Base):
    __tablename__ = "transactions"
    __table_args__ = (
        UniqueConstraint("user_id", "transaction_id", name="uq_user_transaction_id"),
    )

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=True)
    transaction_id = Column(String, index=True, nullable=False)
    date = Column(Date, index=True, nullable=False)
    merchant = Column(String, index=True, nullable=False)
    category = Column(String, index=True, nullable=False)
    amount = Column(Float, nullable=False)
    balance = Column(Float, nullable=False)
    description = Column(String, nullable=True)

    # Anomaly detection & human-in-the-loop review
    is_anomaly = Column(Boolean, default=False, index=True, nullable=False)
    anomaly_score = Column(Float, default=0.0, nullable=False)
    anomaly_status = Column(String, default="pending", nullable=False)  # pending | confirmed | dismissed
    anomaly_reason = Column(String, nullable=True)
    review_note = Column(String, nullable=True)
