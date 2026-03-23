"""Pydantic models for Chat Marvin backend."""

from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel


# User models
class UserCreate(BaseModel):
    username: str
    password: str


class UserLogin(BaseModel):
    username: str
    password: str


class UserResponse(BaseModel):
    id: str
    username: str
    role: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse


# Model configuration models
class ModelCreate(BaseModel):
    name: str
    provider: str
    api_url: str
    api_key: str
    model_id: str


class ModelUpdate(BaseModel):
    name: Optional[str] = None
    provider: Optional[str] = None
    api_url: Optional[str] = None
    api_key: Optional[str] = None
    model_id: Optional[str] = None
    enabled: Optional[bool] = None


class ModelResponse(BaseModel):
    id: str
    name: str
    provider: str
    api_url: str
    model_id: str
    enabled: bool
    sort_order: int


class ModelAdminResponse(BaseModel):
    id: str
    name: str
    provider: str
    api_url: str
    api_key: str
    model_id: str
    enabled: bool
    sort_order: int


# Prompt models
class PromptCreate(BaseModel):
    model_id: Optional[str] = None
    name: str
    system_prompt: str


class PromptUpdate(BaseModel):
    name: Optional[str] = None
    system_prompt: Optional[str] = None
    enabled: Optional[bool] = None


class PromptResponse(BaseModel):
    id: str
    model_id: Optional[str]
    name: str
    system_prompt: str
    enabled: bool


# Conversation models
class ConversationCreate(BaseModel):
    title: str
    model_id: Optional[str] = None


class ConversationResponse(BaseModel):
    id: str
    user_id: str
    title: str
    model_id: Optional[str]
    created_at: datetime
    updated_at: datetime


# Message models
class MessageCreate(BaseModel):
    role: str
    content: str
    attachments: Optional[str] = None


class MessageResponse(BaseModel):
    id: str
    role: str
    content: str
    attachments: Optional[str]
    model_id: Optional[str]
    created_at: datetime


# Chat request model
class ChatRequest(BaseModel):
    message: str
    model_id: str
    conversation_id: Optional[str] = None
    attachments: Optional[List[str]] = None
